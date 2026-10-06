import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { pathname, origin } = req.nextUrl;
  const redirect = (path: string) => NextResponse.redirect(new URL(path, origin));

  if (!req.auth) return redirect("/login");
  // Soft-deleted account with a still-valid session: bounce to login with
  // a clear reason (they cannot use the app until restored).
  if (req.auth.user.deleted && pathname !== "/login") return redirect("/login?error=deleted");

  const { yearLevel } = req.auth.user;

  if (!yearLevel && pathname !== "/onboarding") return redirect("/onboarding");

  // Lab variant: no self-service registration gate — department membership
  // comes from the roster at account creation (src/lib/lab-roster.ts) or
  // gets set later by an admin, never by the user themselves. A MEMBER with
  // zero departments (not yet in the roster) is a normal, permanent state
  // here, not something to redirect out of — they just see everything
  // read-only (see permissions.ts canViewTask).
});

export const config = {
  // Everything except the login/error pages, NextAuth's own routes,
  // Next.js internals, and public static assets (branding images the
  // login page itself needs to render while signed out) stays behind auth.
  // api/line/webhook is excluded too — LINE's servers call it with no
  // session cookie at all; it's protected by HMAC signature verification
  // instead (src/lib/line.ts verifyLineSignature). Same story for
  // api/discord/interactions — Discord calls it directly with no session,
  // protected by Ed25519 signature verification instead (src/lib/discord.ts).
  // api/discord/meeting-reminder is the systemd timer's cron hit — no
  // session either, protected by CRON_SECRET instead (same pattern as
  // api/line/reminder).
  matcher: [
    "/((?!login|fonts/|api/auth|api/line/webhook|api/line/reminder|api/discord/interactions|api/discord/meeting-reminder|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:jpg|jpeg|png|gif|webp|svg|ico)$).*)",
  ],
};
