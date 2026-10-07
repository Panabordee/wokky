import NextAuth from "next-auth";
import { cookies } from "next/headers";
import { ADMIN_VIEW_COOKIE, effectiveRole } from "@/lib/admin-view";
import { db } from "@/lib/db";
import { isRegistrationOpen } from "@/lib/registration";
import { signInLabMember } from "@/lib/lab-sign-in";
import type { OrgRole, YearLevel } from "@prisma/client";

// Kept as an env var (not hardcoded) so a fork of this repo can allow a
// different organization's emails without touching core logic — see
// camp-management-full-spec.md section 3 (Open Source Strategy).
const ALLOWED_EMAIL_REGEX = new RegExp(process.env.ALLOWED_EMAIL_REGEX ?? "^$");

// President lock: when PRESIDENT_EMAIL is set, exactly that account holds
// the PRESIDENT role. Sign-ins with that email are forced to PRESIDENT on
// every session refresh (so even an accidental role change in the admin
// panel self-heals), and nobody else can ever bootstrap into the role —
// the first-sign-in-becomes-president fallback only fires when the env var
// is unset. Set PRESIDENT_EMAIL in .env.local to activate.
// President lock supports MULTIPLE presidents: comma-separated emails in
// PRESIDENT_EMAIL (e.g. "a@x,b@y"). Everyone on the list is forced to
// PRESIDENT on every session refresh; nobody else can hold the role.
const PRESIDENT_EMAILS = (process.env.PRESIDENT_EMAIL ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export function isPresidentEmail(email: string): boolean {
  return PRESIDENT_EMAILS.length > 0 && PRESIDENT_EMAILS.includes(email.toLowerCase());
}

// Reused by admin "add user by email" (user-actions.ts) so manual entries
// and Google sign-ins follow the same org gate.
export function isAllowedEmail(email: string): boolean {
  return ALLOWED_EMAIL_REGEX.test(email);
}

// Year level derived from the student-id prefix (KMITL admission year):
// 69 → YEAR_1, 68 → YEAR_2, 67 → YEAR_3. Unknown prefixes (other admission
// years) return null and the user falls back to the onboarding picker.
const YEAR_BY_PREFIX: Record<string, YearLevel> = {
  "69": "YEAR_1",
  "68": "YEAR_2",
  "67": "YEAR_3",
};

function yearLevelFromStudentId(studentId: string): YearLevel | null {
  return YEAR_BY_PREFIX[studentId.slice(0, 2)] ?? null;
}

// Exported for admin "add user by email" so pre-created accounts get the
// same auto-derived year level as Google sign-ins.
export function deriveYearLevel(studentId: string): YearLevel | null {
  return yearLevelFromStudentId(studentId);
}

// Lab variant: authentik (the lab's existing IdP, OIDC) instead of Google —
// see LAB_PLAN.md. NextAuth auto-discovers the authorization/token/userinfo
// endpoints from `${issuer}/.well-known/openid-configuration`, so only the
// issuer + client credentials are needed here.
const Authentik = {
  id: "authentik",
  name: "Authentik",
  type: "oidc" as const,
  issuer: process.env.AUTHENTIK_ISSUER,
  clientId: process.env.AUTHENTIK_CLIENT_ID,
  clientSecret: process.env.AUTHENTIK_CLIENT_SECRET,
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Authentik],
  session: { strategy: "jwt" },
  // trustHost alone doesn't work here: Next.js's self-hosted server builds
  // NextRequest.url from its own bind address, not the incoming Host header,
  // regardless of what the reverse proxy forwards — confirmed by direct
  // testing. AUTH_URL must be set explicitly to the public domain in
  // production (.env.local); local dev without it falls back to localhost.
  trustHost: true,
  pages: {
    // A rejected sign-in redirects back here with ?error=... — the login
    // page itself renders the error banner (matches the mockup, which
    // shows this inline rather than on a separate page).
    error: "/login",
  },
  callbacks: {
    async signIn({ profile }) {
      const email = (profile?.email ?? "").trim().toLowerCase();
      return signInLabMember({
        email,
        sub: profile?.sub ?? "",
        name: profile?.name ?? "",
        picture: profile?.picture,
      }, isPresidentEmail(email));
    },
    async jwt({ token }) {
      if (!token.email) return token;
      // Re-read on every call (not just at sign-in) so a role/year-level
      // change or onboarding completion takes effect without forcing a
      // re-login — this app is small/low-traffic enough that the extra
      // query per session check is a fine trade-off for correctness.
      const dbUser = await db.user.findUnique({
        where: { email: token.email.toLowerCase() },
        // Ordered so index 0 is always the primary department — code
        // elsewhere (e.g. the home page's check-in filter) reads
        // departmentIds[0] assuming that.
        include: {
          departments: { select: { departmentId: true }, orderBy: { isPrimary: "desc" } },
          projectMemberships: { select: { projectId: true } },
          labRosterMember: { select: { isYearHead: true } },
        },
      });
      if (dbUser) {
        // Self-healing admin lock: a PRESIDENT_EMAIL account or a roster
        // year-head always reads back as PRESIDENT (and nobody else does,
        // if they were ever manually promoted then later removed from
        // either list) while whichever mechanism applies stays active.
        const isLockedPresident = isPresidentEmail(dbUser.email) || dbUser.labRosterMember?.isYearHead === true;
        const orgRole = isLockedPresident
          ? "PRESIDENT"
          : dbUser.orgRole === "PRESIDENT"
            ? "MEMBER"
            : dbUser.orgRole;
        token.id = dbUser.id;
        token.orgRole = dbUser.deletedAt ? "MEMBER" : orgRole;
        token.yearLevel = dbUser.yearLevel;
        token.nickname = dbUser.nickname;
        token.departmentIds = dbUser.departments.map((d) => d.departmentId);
        token.projectIds = dbUser.projectMemberships.map((m) => m.projectId);
        token.deleted = dbUser.deletedAt !== null;
        // Only relevant before registration, but cheap enough to always
        // refresh alongside everything else here.
        token.registrationOpen = await isRegistrationOpen();
      } else {
        // A hard-deleted account must not retain old memberships/admin claims.
        token.deleted = true;
        token.orgRole = "MEMBER";
        token.departmentIds = [];
        token.projectIds = [];
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.realOrgRole = token.orgRole as OrgRole;
        let view: string | undefined;
        // Proxy can resolve a session outside the Server Component cookie store.
        try { view = (await cookies()).get(ADMIN_VIEW_COOKIE)?.value; } catch { view = undefined; }
        session.user.orgRole = effectiveRole(session.user.realOrgRole, view);
        session.user.viewAsUser = session.user.orgRole !== session.user.realOrgRole;
        session.user.yearLevel = token.yearLevel ?? null;
        session.user.nickname = token.nickname ?? null;
        session.user.departmentIds = token.departmentIds ?? [];
        session.user.projectIds = token.projectIds ?? [];
        session.user.registrationOpen = token.registrationOpen ?? true;
        session.user.deleted = (token.deleted as boolean) ?? false;
      }
      return session;
    },
  },
});
