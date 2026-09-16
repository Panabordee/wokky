import { ADMIN_ROLES, type PermissionUser } from "@/lib/permissions";

// Project-level checks — separate from permissions.ts because they need
// the project's member/lead list, not just the viewer's own memberships.

export type PermissionProject = {
  createdById: string;
  leadUserIds: string[];
};

export function isProjectLead(userId: string, project: PermissionProject): boolean {
  return project.createdById === userId || project.leadUserIds.includes(userId);
}

// Any signed-in member can propose a new project (spec: "เราขอทำโปรเจกต์").
export function canCreateProject(): boolean {
  return true;
}

// Editing project details (name/description/headcount/required
// departments), approving/rejecting join requests, adding/removing
// members, changing status — the project's own lead, or an org admin.
export function canManageProject(userId: string, user: PermissionUser, project: PermissionProject): boolean {
  return ADMIN_ROLES.includes(user.orgRole) || isProjectLead(userId, project);
}
