"use server";

import { auth, signOut } from "@/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_ROLES } from "@/lib/permissions";
import { ADMIN_VIEW_COOKIE } from "@/lib/admin-view";

export async function changeAdminView(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted || !ADMIN_ROLES.includes(session.user.realOrgRole)) throw new Error("Forbidden");
  const mode = formData.get("mode");
  if (mode !== "admin" && mode !== "user") throw new Error("Invalid view");
  (await cookies()).set(ADMIN_VIEW_COOKIE, mode, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86400 });
  redirect(mode === "admin" ? "/lab-ops-7c92d4" : "/");
}

export async function logout() {
  (await cookies()).delete(ADMIN_VIEW_COOKIE);
  await signOut({ redirectTo: "/login" });
}
