import type { Prisma } from "@prisma/client";
import { ADMIN_ROLES, type PermissionUser } from "@/lib/permissions";

export type VisibilityUser = PermissionUser & { id: string };

// Share these DB predicates across list, detail, search and external readers.
// Explicit project members may be from another department. Required departments
// are the departments invited by the creator; everyone else is excluded.
export function projectVisibility(user: VisibilityUser): Prisma.ProjectWhereInput {
  if (ADMIN_ROLES.includes(user.orgRole)) return {};
  return { OR: [
    { createdById: user.id },
    { members: { some: { userId: user.id } } },
    { requiredDepartments: { some: { departmentId: { in: user.departmentIds } } } },
  ] };
}

// Reporting a problem never makes it public to other departments, even if a
// project is attached. Only the reporter, receiving department and admins see it.
export function issueVisibility(user: VisibilityUser): Prisma.HelpRequestWhereInput {
  if (ADMIN_ROLES.includes(user.orgRole)) return {};
  return { OR: [
    { raisedByUserId: user.id },
    { targetDepartmentId: { in: user.departmentIds } },
  ] };
}

export function taskVisibility(user: PermissionUser): Prisma.TaskWhereInput {
  if (ADMIN_ROLES.includes(user.orgRole)) return {};
  return { OR: [{ projectId: null }, { isPublic: true }, { projectId: { in: user.projectIds } }] };
}

export function meetingVisibility(user: PermissionUser): Prisma.MeetingWhereInput {
  if (ADMIN_ROLES.includes(user.orgRole)) return {};
  return { OR: [{ scope: "ALL" }, ...(user.orgRole === "DEPT_HEAD" || user.orgRole === "DEPT_VICE_HEAD" ? [{ scope: "HEADS" as const }] : []), { scope: "DEPARTMENT", departments: { some: { departmentId: { in: user.departmentIds } } } }] };
}
