import { auth } from "@/auth";
import { db } from "@/lib/db";

// Fail-safe in-app notification writes — never break the action that
// triggers them. Recipients are deduped and the actor never notifies
// themselves.

export type NotificationInput = {
  userIds: string[];
  excludeUserId?: string;
  type: "task" | "comment" | "meeting" | "announcement";
  title: string;
  body?: string;
  link?: string;
};

export async function notifyUsers(input: NotificationInput): Promise<void> {
  const { userIds, excludeUserId, type, title, body, link } = input;
  const unique = [...new Set(userIds)].filter((id) => id && id !== excludeUserId);
  if (unique.length === 0) return;

  try {
    await db.notification.createMany({
      data: unique.map((userId) => ({ userId, type, title, body: body ?? null, link: link ?? null })),
    });
  } catch (err) {
    console.error("[notify] write failed:", err);
  }
}

// Members of the given departments (board/meeting fan-out — those stay
// department-scoped).
export async function memberIdsOfDepartments(departmentIds: string[]): Promise<string[]> {
  if (departmentIds.length === 0) return [];
  const rows = await db.userDepartment.findMany({
    where: { departmentId: { in: departmentIds }, user: { deletedAt: null } },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

// Members of a project (task fan-out — tasks belong to a Project now).
export async function memberIdsOfProject(projectId: string): Promise<string[]> {
  const rows = await db.projectMember.findMany({
    where: { projectId, user: { deletedAt: null } },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

// The actor for logging context (used where we already have a session).
export async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}
