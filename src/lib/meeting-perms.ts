import { ADMIN_ROLES } from "@/lib/permissions";
import type { PermissionUser } from "@/lib/permissions";
import type { MeetingScope } from "@prisma/client";

// Who may schedule what:
//   president/vice-president → everything (ทุกฝ่าย / หัวหน้า+รอง / ฝ่าย — any departments)
//   DEPT_HEAD / DEPT_VICE_HEAD → DEPARTMENT-scope meetings for their own
//   departments only
export function canCreateMeeting(
  user: PermissionUser,
  scope: MeetingScope,
  departmentIds: string[],
): boolean {
  if (ADMIN_ROLES.includes(user.orgRole)) return true;
  if (user.orgRole !== "DEPT_HEAD" && user.orgRole !== "DEPT_VICE_HEAD") return false;
  if (scope !== "DEPARTMENT") return false;
  return (
    departmentIds.length > 0 && departmentIds.every((id) => user.departmentIds.includes(id))
  );
}

export function canViewMeeting(
  user: PermissionUser,
  scope: MeetingScope,
  departmentIds: string[],
): boolean {
  if (ADMIN_ROLES.includes(user.orgRole)) return true;
  if (scope === "ALL") return true;
  if (scope === "HEADS") return user.orgRole === "DEPT_HEAD" || user.orgRole === "DEPT_VICE_HEAD";
  return departmentIds.some((id) => user.departmentIds.includes(id));
}
