import type { OrgRole } from "@prisma/client";

// Mirrors the permission matrix documented in prisma/schema.prisma and
// camp-management-full-spec.md section 2.4 — keep both in sync if this
// changes.

export type PermissionUser = {
  orgRole: OrgRole;
  departmentIds: string[];
  // Project memberships (LEAD or MEMBER) — lab variant: tasks belong to a
  // Project, not a Department, so this is what task view/edit checks use.
  projectIds: string[];
};

export type PermissionTask = {
  projectId: string | null;
  isPublic?: boolean;
};

// Kept exported: task/comment delete checks need the raw role list.
export const ADMIN_ROLES: OrgRole[] = ["PRESIDENT", "VICE_PRESIDENT"];
const DEPT_EDIT_ROLES: OrgRole[] = ["DEPT_HEAD", "DEPT_VICE_HEAD"];

// System-level (org-wide)
export function canManageDepartments(user: PermissionUser): boolean {
  return user.orgRole === "PRESIDENT";
}

export function canManageUsers(user: PermissionUser): boolean {
  return ADMIN_ROLES.includes(user.orgRole);
}

export function canChangeOrgRole(user: PermissionUser): boolean {
  return ADMIN_ROLES.includes(user.orgRole);
}

export function canGrantSecondDepartment(user: PermissionUser): boolean {
  return ADMIN_ROLES.includes(user.orgRole);
}

export function canAnnounce(user: PermissionUser): boolean {
  return ADMIN_ROLES.includes(user.orgRole);
}

// Not in the spec's explicit matrix (section 2.4 only covers task/board and
// system-level actions) — treated the same as canAnnounce since the
// event-day schedule is org-wide, not department-scoped, like announcements.
// See PROGRESS.md "decided with a placeholder" section.
export function canManageSchedule(user: PermissionUser): boolean {
  return ADMIN_ROLES.includes(user.orgRole);
}

// Task-level (depends on the task's Project, if any)
// Org-wide task visibility is reserved for the presidency.
export function canViewAllTasks(user: PermissionUser): boolean {
  return ADMIN_ROLES.includes(user.orgRole);
}

// A task with no project (projectId null) is an org-wide ("ทุกฝ่าย") task:
// everyone sees it, but only the presidency can edit/update it.
export function isOrgWideTask(task: PermissionTask): boolean {
  return task.projectId === null;
}

export function canViewTask(user: PermissionUser, task: PermissionTask): boolean {
  if (isOrgWideTask(task)) return true;
  // Public tasks are viewable by everyone (a project can open one up).
  if (task.isPublic) return true;
  if (canViewAllTasks(user)) return true;
  // A member not in ANY project yet sees every task read-only instead of
  // being stuck seeing almost nothing — canEditTask below does NOT get
  // this bypass, so they still can't act on anything outside org-wide/admin.
  if (user.projectIds.length === 0) return true;
  return user.projectIds.includes(task.projectId as string);
}

// Any member of the task's project (lead or not) can edit/update it —
// joining a project is what grants working rights on its tasks. Deleting
// a task is narrower (see canDeleteTask).
export function canEditTask(user: PermissionUser, task: PermissionTask): boolean {
  if (isOrgWideTask(task)) return ADMIN_ROLES.includes(user.orgRole);
  if (ADMIN_ROLES.includes(user.orgRole)) return true;
  return user.projectIds.includes(task.projectId as string);
}

// Only the project's LEAD (or an org admin) can delete one of its tasks —
// `isProjectLead` is computed by the caller from that project's member
// list (see src/lib/project-permissions.ts).
export function canDeleteTask(user: PermissionUser, task: PermissionTask, isProjectLead: boolean): boolean {
  if (ADMIN_ROLES.includes(user.orgRole)) return true;
  if (isOrgWideTask(task)) return false;
  return isProjectLead;
}

export function canPublishBoardItem(
  user: PermissionUser,
  item: { departmentId: string },
): boolean {
  if (ADMIN_ROLES.includes(user.orgRole)) return true;
  return DEPT_EDIT_ROLES.includes(user.orgRole) && user.departmentIds.includes(item.departmentId);
}

// Spec 2.6: "เห็น/upload เฉพาะคนในฝ่ายนั้น" (view/upload restricted to that
// department's own members) — admins get the same org-wide oversight
// access they have everywhere else.
export function canAccessDepartmentBoard(user: PermissionUser, departmentId: string): boolean {
  return ADMIN_ROLES.includes(user.orgRole) || user.departmentIds.includes(departmentId);
}
