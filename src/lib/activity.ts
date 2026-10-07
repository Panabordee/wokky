import { auth } from "@/auth";
import { db } from "@/lib/db";

// Fail-safe activity logging: a log write must never break the server
// action it accompanies (worst case we lose one audit line).

export type ActivityAction =
  | "avatar.update"
  | "comment"| "user.restore"
  | "user.hard_delete"
  | "user.delete"| "meeting.update"
  | "meeting.finish"
  | "meeting.cancel"
  | "meeting.delete"| "task.create"
  | "task.status"
  | "task.title"
  | "task.deadline"
  | "task.delete"
  | "task.accept"
  | "task.visibility"
  | "task.issue"
  | "comment"
  | "comment.delete"
  | "board.create"
  | "board.publish"
  | "board.delete"
  | "department.create"
  | "department.update"
  | "department.delete"
  | "user.create"
  | "user.delete"
  | "user.update"
  | "user.department.remove"
  | "user.department.self"
  | "registration.toggle"
  | "announcement.create"
  | "announcement.update"
  | "announcement.delete"
  | "schedule.create"
  | "schedule.update"
  | "schedule.delete"
  | "meeting.create"
  | "meeting.delete"
  | "minutes.upload"
  | "minutes.delete"
  | "project.create"
  | "project.status"
  | "project.rename"
  | "project.join_request"
  | "project.join_decide"
  | "project.member_remove"
  | "helprequest.create"
  | "helprequest.status";

export async function logActivity(action: ActivityAction, detail?: string, targetId?: string): Promise<void> {
  try {
    const session = await auth();
    if (!session?.user?.id) return;
    await db.activityLog.create({
      data: { userId: session.user.id, action, detail: detail ?? null, targetId: targetId ?? null },
    });
  } catch (err) {
    console.error("[activity] log write failed:", err);
  }
}
