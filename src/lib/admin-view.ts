import type { OrgRole } from "@prisma/client";
import { ADMIN_ROLES } from "@/lib/permissions";

export const ADMIN_VIEW_COOKIE = "worky-view";
export function effectiveRole(realRole: OrgRole, view: string | undefined): OrgRole {
  return ADMIN_ROLES.includes(realRole) && view === "user" ? "MEMBER" : realRole;
}
