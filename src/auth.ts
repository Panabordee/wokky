import NextAuth from "next-auth";
import { db } from "@/lib/db";
import { isRegistrationOpen } from "@/lib/registration";
import { findRosterEntry, isYearHeadName, ensureDepartments } from "@/lib/lab-roster";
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
      const email = profile?.email ?? "";
      const existing = await db.user.findUnique({ where: { email } });
      // Normal gate is the org email pattern — EXCEPT an admin can already
      // pre-register an arbitrary email via "เพิ่มผู้ใช้ด้วยอีเมล" in the
      // admin panel; that row's mere existence IS the granted exception,
      // regardless of domain, so it must bypass the regex here too.
      if (!ALLOWED_EMAIL_REGEX.test(email) && !existing) return false;

      // `googleSub` (DB column name, unchanged from the main branch's schema
      // to keep this diff mergeable) now holds the OIDC `sub` claim from
      // authentik instead of Google's — same purpose either way: a stable,
      // provider-issued id for this account.
      const oidcSub = profile?.sub ?? "";
      if (existing?.deletedAt) {
        // Soft-deleted account: row kept for history, but signing in is not
        // allowed until an admin restores it.
        return false;
      }
      if (existing) {
        const emailLocalPart = email.split("@")[0];
        await db.user.update({
          where: { email },
          data: {
            name: profile?.name ?? existing.name,
            // Don't clobber a custom-uploaded avatar with the IdP's photo on
            // every re-login — only fill it in if nothing's set yet.
            avatarUrl: existing.avatarUrl ?? profile?.picture,
            googleSub: oidcSub,
            // Backfill for accounts created before studentId derivation
            // existed (or while it was briefly missing) — never overwrite
            // one that's already set.
            studentId: existing.studentId ?? (/^\d+$/.test(emailLocalPart) ? emailLocalPart : null),
          },
        });
        return true;
      }

      // Lab variant: no self-registration, no admin /bind — department(s),
      // year, and year-head-→-admin status all come from the hardcoded
      // roster (src/lib/lab-roster.ts), looked up by the authentik `name`
      // claim. This only runs at account creation; an admin can freely
      // change any of it afterward from /admin without it being reset on
      // next login (unlike the year-head→PRESIDENT self-heal in the jwt
      // callback below, which is deliberately sticky).
      const name = profile?.name ?? email;
      const roster = findRosterEntry(name);

      // With PRESIDENT_EMAIL set, that account is also forced PRESIDENT.
      // Without it (and not a roster year-head), the very first account
      // ever to sign in becomes PRESIDENT as a bootstrap safety net so the
      // app is never totally unadministrable.
      const userCount = await db.user.count();
      const isPresident =
        isYearHeadName(name) || (PRESIDENT_EMAILS.length > 0 ? isPresidentEmail(email) : userCount === 0);

      // Student id: still the local part of the email, same as the old
      // KMITL-specific logic — but only when it actually looks like one
      // (all digits), since ALLOWED_EMAIL_REGEX is wide open now and not
      // every authentik account's email will follow that shape.
      const emailLocalPart = email.split("@")[0];
      const studentId = /^\d+$/.test(emailLocalPart) ? emailLocalPart : null;

      const newUser = await db.user.create({
        data: {
          email,
          googleSub: oidcSub,
          name,
          avatarUrl: profile?.picture,
          studentId,
          orgRole: isPresident ? "PRESIDENT" : "MEMBER",
          yearLevel: roster?.year ?? null,
        },
      });

      if (roster && roster.departments.length > 0) {
        await ensureDepartments();
        const departments = await db.department.findMany({ where: { name: { in: roster.departments } } });
        if (departments.length < roster.departments.length) {
          console.warn(`[auth] roster department name(s) not found in DB for ${name}:`, roster.departments);
        }
        await db.userDepartment.createMany({
          data: departments.map((d, i) => ({ userId: newUser.id, departmentId: d.id, isPrimary: i === 0 })),
        });
      }
      return true;
    },
    async jwt({ token }) {
      if (!token.email) return token;
      // Re-read on every call (not just at sign-in) so a role/year-level
      // change or onboarding completion takes effect without forcing a
      // re-login — this app is small/low-traffic enough that the extra
      // query per session check is a fine trade-off for correctness.
      const dbUser = await db.user.findUnique({
        where: { email: token.email },
        // Ordered so index 0 is always the primary department — code
        // elsewhere (e.g. the home page's check-in filter) reads
        // departmentIds[0] assuming that.
        include: {
          departments: { select: { departmentId: true }, orderBy: { isPrimary: "desc" } },
          projectMemberships: { select: { projectId: true } },
        },
      });
      if (dbUser) {
        // Self-healing admin lock: a PRESIDENT_EMAIL account or a roster
        // year-head always reads back as PRESIDENT (and nobody else does,
        // if they were ever manually promoted then later removed from
        // either list) while whichever mechanism applies stays active.
        const isLockedPresident = isPresidentEmail(dbUser.email) || isYearHeadName(dbUser.name);
        const orgRole = isLockedPresident
          ? "PRESIDENT"
          : dbUser.orgRole === "PRESIDENT"
            ? "MEMBER"
            : dbUser.orgRole;
        token.id = dbUser.id;
        token.orgRole = orgRole;
        token.yearLevel = dbUser.yearLevel;
        token.nickname = dbUser.nickname;
        token.departmentIds = dbUser.departments.map((d) => d.departmentId);
        token.projectIds = dbUser.projectMemberships.map((m) => m.projectId);
        token.deleted = dbUser.deletedAt !== null;
        // Only relevant before registration, but cheap enough to always
        // refresh alongside everything else here.
        token.registrationOpen = await isRegistrationOpen();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.orgRole = token.orgRole as OrgRole;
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
