import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { ADMIN_ROLES, canViewAllTasks, canViewTask } from "@/lib/permissions";
import { canViewMeeting } from "@/lib/meeting-perms";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";
import { taskDeadlineState } from "@/lib/task-deadline";

const ORG_ROLE_LABEL: Record<string, [string, string]> = {
  PRESIDENT: ["admin", "Admin"],
  VICE_PRESIDENT: ["admin", "Admin"],
  DEPT_HEAD: ["หัวหน้าฝ่าย", "Department Head"],
  DEPT_VICE_HEAD: ["รองหัวหน้าฝ่าย", "Deputy Department Head"],
  MEMBER: ["สมาชิก", "Member"],
};

function deadlineBadge(deadline: Date | null, t: (th: string, en: string) => string) {
  if (!deadline) return { label: t("ไม่มีกำหนด", "No deadline"), cls: "bg-app-surface-2 text-app-text-sub" };
  const { days: diffDays, overdue } = taskDeadlineState(deadline);
  if (overdue)
    return { label: diffDays === 0 ? t("เลยกำหนดวันนี้", "Overdue today") : t(`เลย ${Math.abs(diffDays)} วัน`, `${Math.abs(diffDays)}d overdue`), cls: "bg-app-danger-soft text-app-danger" };
  if (diffDays <= 3)
    return {
      label: diffDays === 0 ? t("วันนี้", "Today") : t(`อีก ${diffDays} วัน`, `${diffDays}d left`),
      cls: "bg-app-accent-soft text-app-accent",
    };
  return { label: t(`อีก ${diffDays} วัน`, `${diffDays}d left`), cls: "bg-app-surface-2 text-app-text-sub" };
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t, locale } = await getT();
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  // Org-wide tasks (no project link) are visible to everyone; a member
  // with no project memberships sees everything, same as an admin.
  const taskWhere =
    canViewAllTasks(user) || user.projectIds.length === 0
      ? undefined
      : { OR: [{ projectId: null }, { projectId: { in: user.projectIds } }, { isPublic: true }] };

  const receivingWhere = ADMIN_ROLES.includes(user.orgRole) ? {} : { targetDepartmentId: { in: user.departmentIds } };
  const [total, done, overdue, dueSoon, latestAnnouncement, upcomingMeetings, awaitingCount, receivedIssues] = await Promise.all([
    db.task.count({ where: taskWhere }),
    db.task.count({ where: { ...taskWhere, status: "DONE" } }),
    db.task.count({ where: { ...taskWhere, status: { not: "DONE" }, deadline: { lt: new Date() } } }),
    db.task.findMany({
      where: { ...taskWhere, status: { not: "DONE" } },
      include: { project: true },
      orderBy: { deadline: "asc" },
      take: 4,
    }),
    db.announcement.findFirst({
      where: {
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: "desc" },
    }),
    db.meeting.findMany({
      where: { meetingAt: { gt: new Date() } },
      include: { departments: { select: { departmentId: true } } },
      orderBy: { meetingAt: "asc" },
      take: 6,
    }),
    db.helpRequest.count({ where: { ...receivingWhere, status: "OPEN" } }),
    db.helpRequest.findMany({ where: { ...receivingWhere, status: "OPEN" }, include: { raisedBy: true, targetDepartment: true }, orderBy: { createdAt: "asc" }, take: 3 }),
  ]);

  const dueSoonTasks = dueSoon.filter((t) => canViewTask(user, { projectId: t.projectId, isPublic: t.isPublic }));

  type UpcomingItem = { key: string; at: Date; title: string; location: string | null; visible: boolean };
  const upcoming: UpcomingItem[] = [
    ...upcomingMeetings.map(
      (m): UpcomingItem => ({
        key: m.id,
        at: m.meetingAt,
        title: m.title,
        location: m.location,
        visible: canViewMeeting(user, m.scope, m.departments.map((d) => d.departmentId)),
      }),
    ),
  ]
    .filter((i) => i.visible)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 5);

  return (
    <div className="app-page xl:grid xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.85fr)] xl:items-start xl:gap-x-6">
      <div className="pengu-workspace-banner xl:col-span-2">
        <div className="relative z-10">
        <h1 className="mt-2 text-xl font-extrabold text-app-text lg:text-3xl">
          {t("สวัสดี", "Hi")}, {displayName({ name: session.user.name ?? "", nickname: session.user.nickname })}
        </h1>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-app-surface-2 px-3 py-1.5 text-xs font-bold text-app-text-sub">
          <Icon name="badge" size={15} />
          {t(...(ORG_ROLE_LABEL[session.user.orgRole] ?? [session.user.orgRole, session.user.orgRole]))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/projects" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-app-accent px-4 py-2 text-sm font-bold text-app-accent-text"><Icon name="view_kanban" size={18} />{t("เปิดโปรเจกต์", "Open projects")}</Link>
          <Link href="/tasks/new" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-app-border bg-app-surface px-4 py-2 text-sm font-bold text-app-text"><Icon name="add" size={18} />{t("เพิ่มงาน", "Add task")}</Link>
        </div>
        </div>
        <Image src="/brand/worky-server.png" alt="" width={290} height={290} className="pengu-workspace-mascot" unoptimized />
      </div>

      {latestAnnouncement && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-app-accent/20 bg-app-accent-soft p-3.5 xl:col-span-2">
          <span className="text-xl">📣</span>
          <div className="flex-1">
            <p className="text-[13px] font-semibold leading-snug text-app-text">{latestAnnouncement.text}</p>
            {latestAnnouncement.fileUrl && (
              <a
                href={`/api/announcement-files/${latestAnnouncement.id}`}
                className="mt-1 inline-flex items-center gap-1 rounded-lg bg-app-surface px-2 py-1 text-[11px] font-bold text-app-accent"
              >
                <Icon name="attach_file" size={13} />
                {t("ไฟล์แนบ", "Attachment")}
              </a>
            )}
          </div>
        </div>
      )}

      <div className="mt-[18px] grid grid-cols-3 gap-2.5 xl:col-start-1">
        <div className="rounded-2xl border border-app-border bg-app-surface p-3.5 text-center shadow-sm">
          <p className="text-[22px] font-extrabold text-app-text">{total}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-app-text-sub">{t("งานทั้งหมด", "Total tasks")}</p>
        </div>
        <div className="rounded-2xl border border-app-success/10 bg-app-success-soft p-3.5 text-center">
          <p className="text-[22px] font-extrabold text-app-success">{done}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-app-success">{t("เสร็จแล้ว", "Done")}</p>
        </div>
        <div className="rounded-2xl border border-app-danger/10 bg-app-danger-soft p-3.5 text-center">
          <p className="text-[22px] font-extrabold text-app-danger">{overdue}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-app-danger">{t("เลยกำหนด", "Overdue")}</p>
        </div>
      </div>

      <aside className={`mt-[18px] rounded-2xl border border-app-border bg-app-surface p-5 xl:col-start-2 xl:row-span-3 ${latestAnnouncement ? "xl:row-start-3" : "xl:row-start-2"}`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-app-text"><Icon name="support_agent" size={20} className="text-app-accent" />{t("เรื่องรอรับ", "Awaiting response")}</h2>
          <span className="rounded-full bg-app-warning-soft px-2.5 py-1 text-xs font-bold text-app-warning">{awaitingCount}</span>
        </div>
        <div className="mt-4 grid gap-2">
          {receivedIssues.map(issue => <Link key={issue.id} href={`/requests/${issue.id}`} className="rounded-xl border border-app-border bg-app-surface-2 p-3">
            <p className="break-words text-sm font-bold text-app-text">{issue.title}</p>
            <p className="mt-1 text-xs text-app-text-sub">{displayName(issue.raisedBy)} · {issue.targetDepartment?.name}</p>
          </Link>)}
          {!receivedIssues.length && <div className="flex items-center gap-3 rounded-xl bg-app-surface-2 px-3 py-5 text-sm text-app-text-sub"><Image src="/brand/pengu-v2/eh.png" alt="" width={72} height={72} className="h-16 w-16 object-contain" />{t("ไม่มีเรื่องรอรับ", "No issues awaiting response")}</div>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/requests" className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-app-accent-soft px-3 py-2 text-xs font-bold text-app-accent">{t("ดูเรื่องทั้งหมด", "All issues")}<Icon name="arrow_forward" size={15} /></Link>
          <Link href="/requests/new" className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-app-border px-3 py-2 text-xs font-bold text-app-text"><Icon name="add" size={15} />{t("แจ้งปัญหา", "Report an issue")}</Link>
        </div>
      </aside>

      <section className="mt-[22px] xl:col-start-1">
        <p className="mb-2.5 text-[13px] font-bold text-app-text-sub">{t("ประชุมที่จะถึง", "Upcoming meetings")}</p>
        <div className="grid gap-2 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        {upcoming.map((item) => (
          <Link
            key={item.key}
            href="/meetings"
            className="hover-lift flex items-center gap-3 rounded-2xl bg-app-surface px-3.5 py-3"
          >
            <span
              className="flex h-9 w-9 flex-shrink-0 flex-col items-center justify-center rounded-xl bg-app-success-soft text-app-success"
            >
              <span className="text-[13px] font-extrabold leading-none">{item.at.getDate()}</span>
              <span className="mt-0.5 text-[9px] font-bold leading-none">
                {item.at.toLocaleDateString(locale === "en" ? "en-US" : "th-TH", { month: "short" })}
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-app-text">{item.title}</p>
              <p className="mt-0.5 text-xs text-app-text-sub">
                {t("ประชุม", "Meeting")} ·{" "}
                {item.at.toLocaleString(locale === "en" ? "en-US" : "th-TH", { timeStyle: "short" })}
                {item.location ? ` · ${item.location}` : ""}
              </p>
            </div>
            <Icon
              name="groups"
              size={20}
              className="text-app-success"
            />
          </Link>
        ))}
        {upcoming.length === 0 && (
          <p className="text-xs text-app-text-sub">{t("ยังไม่มีประชุมที่จะถึง", "No upcoming meetings")}</p>
        )}
        </div>
      </section>

      <section className="mt-[22px] xl:col-start-1">
        <p className="mb-2.5 text-[13px] font-bold text-app-text-sub">{t("ใกล้ครบกำหนด", "Coming due")}</p>
        <div className="grid gap-2 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        {dueSoonTasks.map((task) => {
          const badge = deadlineBadge(task.deadline, t);
          return (
            <Link
              key={task.id}
              href={`/tasks/${task.id}`}
              className="hover-lift flex items-center gap-3 rounded-2xl bg-app-surface px-3.5 py-3"
            >
              <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-app-accent" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-app-text">{task.title}</p>
                <p className="mt-0.5 text-xs text-app-text-sub">
                  {task.project?.name ?? t("ทุกฝ่าย", "All departments")}
                </p>
              </div>
              <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}>
                {badge.label}
              </span>
            </Link>
          );
        })}
        {dueSoonTasks.length === 0 && <p className="text-sm text-app-text-sub">{t("ไม่มีงานใกล้ครบกำหนด", "No tasks coming due")}</p>}
        </div>
      </section>
    </div>
  );
}
