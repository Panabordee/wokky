import { db } from "@/lib/db";
import { ADMIN_ROLES } from "@/lib/permissions";
import { issueVisibility, projectVisibility, taskVisibility, meetingVisibility, type VisibilityUser } from "@/lib/visibility";

// Logs retain titles after records are removed; fail closed for missing targets.
export async function visibleActivity<T extends { action: string; targetId: string | null }>(user: VisibilityUser, rows: T[]): Promise<T[]> {
  if (ADMIN_ROLES.includes(user.orgRole)) return rows;
  const ids = (prefix: string) => rows.filter(row => row.action.startsWith(prefix) && row.targetId).map(row => row.targetId!);
  const [tasks, projects, issues, meetings] = await Promise.all([
    db.task.findMany({ where: { AND: [taskVisibility(user), { id: { in: ids("task.") } }] }, select: { id: true } }),
    db.project.findMany({ where: { AND: [projectVisibility(user), { id: { in: ids("project.") } }] }, select: { id: true } }),
    db.helpRequest.findMany({ where: { AND: [issueVisibility(user), { id: { in: ids("helprequest.") } }] }, select: { id: true } }),
    db.meeting.findMany({ where: { AND: [meetingVisibility(user), { id: { in: ids("meeting.") } }] }, select: { id: true } }),
  ]);
  const allowed = { task: new Set(tasks.map(row => row.id)), project: new Set(projects.map(row => row.id)), helprequest: new Set(issues.map(row => row.id)), meeting: new Set(meetings.map(row => row.id)) };
  return rows.filter(row => {
    const kind = row.action.split(".")[0];
    if (kind === "announcement") return true;
    if (!(kind in allowed) || !row.targetId) return false;
    return allowed[kind as keyof typeof allowed].has(row.targetId);
  });
}

export async function visibleNotifications<T extends { link: string | null; type?: string }>(user: VisibilityUser, rows: T[]): Promise<T[]> {
  const classified = rows.filter(row => ADMIN_ROLES.includes(user.orgRole) || row.type !== "meeting" || /^\/meetings\?meeting=/.test(row.link ?? "")).map(row => {
    const match = row.link?.match(/^\/(tasks|projects|requests)\/([^/?#]+)(?:[/?#]|$)/);
    const meeting = row.link?.match(/^\/meetings\?meeting=([^&#]+)/);
    if (meeting) return { row, action: "meeting.notification", targetId: meeting[1] };
    return { row, action: match ? `${{ tasks: "task", projects: "project", requests: "helprequest" }[match[1]]}.notification` : "announcement.notification", targetId: match?.[2] ?? null };
  });
  return (await visibleActivity(user, classified)).map(item => item.row);
}
