import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { projectVisibility, issueVisibility, taskVisibility } from "@/lib/visibility";
import { canManageUsers, canViewTask, ADMIN_ROLES } from "@/lib/permissions";
import type { Prisma } from "@prisma/client";
import { canViewMeeting } from "@/lib/meeting-perms";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";

// Search lab content and member names. Tasks currently belong to projects,
// so a person's work means tasks in their projects, not individual assignments.
// Results respect each viewer's permission the same way the source pages
// do, so nothing leaks through search.

function ResultRow({
  href,
  icon,
  title,
  sub,
}: {
  href: string;
  icon: string;
  title: string;
  sub: string;
}) {
  return (
    <Link href={href} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl border border-transparent bg-app-bg px-3.5 py-2.5 transition-colors hover:border-app-accent hover:bg-app-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent">
      <Icon name={icon} size={17} className="text-app-text-sub" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-app-text">{title}</p>
        <p className="truncate text-[11px] text-app-text-sub">{sub}</p>
      </div>
    </Link>
  );
}

function Section({
  icon,
  title,
  count,
  children,
}: {
  icon: string;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <section className="rounded-3xl border border-app-border bg-app-surface p-4 shadow-sm">
      <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-app-text">
        <Icon name={icon} size={17} className="text-app-accent" />
        {title} · {count}
      </p>
      <div className="mt-2 flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q, person } = await searchParams;
  const session = await auth();
  if (!session) return null;

  const query = typeof q === "string" ? q.trim().slice(0, 200) : "";
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const { t, locale } = await getT();
  const selectedPerson = typeof person === "string" ? await db.user.findFirst({
    where: { id: person, deletedAt: null },
    select: { id: true, name: true, nickname: true },
  }) : null;
  const text = { contains: query, mode: "insensitive" as const };
  const personMatch: Prisma.UserWhereInput = {
    deletedAt: null,
    OR: [{ name: text }, { nickname: text }],
  };
  const memberMatch = selectedPerson ? { userId: selectedPerson.id } : { user: personMatch };
  const taskSearch: Prisma.TaskWhereInput = selectedPerson
    ? { project: { members: { some: memberMatch } }, status: { not: "DONE" } }
    : { OR: [{ title: text }, { description: text }, { project: { members: { some: memberMatch } } }] };
  const taskStatus = { TODO: t("ยังไม่เริ่ม", "Not started"), IN_PROGRESS: t("กำลังทำ", "In progress"), DONE: t("เสร็จแล้ว", "Done") };
  const issueStatus = { OPEN: t("รอรับเรื่อง", "Awaiting response"), IN_PROGRESS: t("รับเรื่องแล้ว", "In progress"), RESOLVED: t("แก้แล้ว", "Resolved"), DECLINED: t("ไม่รับเรื่อง", "Declined") };

  const [tasks, boardItems, meetings, people, projects, issues] = query || selectedPerson
    ? await Promise.all([
        db.task
          .findMany({
            where: { AND: [taskSearch, taskVisibility(session.user)] },
            include: { project: true },
            orderBy: { createdAt: "desc" },
          })
          .then((rows) =>
            rows
              .filter((t) =>
                canViewTask(user, {
                  projectId: t.projectId,
                  isPublic: t.isPublic,
                }),
              )
              // Cap AFTER filtering — capping the DB query itself could
              // fill the slice with matches the viewer can't see, hiding
              // visible ones further down the result set.
              .slice(0, 15),
          ),
        selectedPerson ? Promise.resolve([]) : db.boardItem.findMany({
          where: {
            isPublished: true,
            AND: ADMIN_ROLES.includes(user.orgRole) ? [] : [{ OR: [{ departmentId: null }, { departmentId: { in: user.departmentIds } }] }],
            OR: [
              { title: { contains: query, mode: "insensitive" } },
              { tags: { has: query } },
            ],
          },
          include: { department: true },
          take: 10,
        }),
        selectedPerson ? Promise.resolve([]) : db.meeting
          .findMany({
            where: { cancelledAt: null, title: { contains: query, mode: "insensitive" } },
            include: { departments: { select: { departmentId: true } } },
            orderBy: { meetingAt: "desc" },
          })
          .then((rows) =>
            rows
              .filter((m) => canViewMeeting(user, m.scope, m.departments.map((d) => d.departmentId)))
              .slice(0, 10),
          ),
        db.user.findMany({
              where: {
                deletedAt: null,
                ...(selectedPerson ? { id: selectedPerson.id } : { OR: [
                  { name: text }, { nickname: text },
                  ...(canManageUsers(user) ? [{ email: text }, { studentId: { contains: query } }] : []),
                ] }),
              },
              select: { id: true, name: true, nickname: true, departments: { select: { department: { select: { name: true } } } } },
              orderBy: { name: "asc" },
              take: 10,
            }),
        db.project.findMany({
          where: { AND: [projectVisibility(session.user), selectedPerson ? { members: { some: memberMatch } } : { OR: [{ name: text }, { description: text }, { members: { some: memberMatch } }] }] },
          orderBy: { updatedAt: "desc" },
          take: 15,
        }),
        db.helpRequest.findMany({
          where: { AND: [issueVisibility(session.user), selectedPerson ? { raisedByUserId: selectedPerson.id } : { OR: [
            { title: text }, { description: text }, { responsePlan: text },
            { raisedBy: personMatch }, { targetDepartment: { name: text } }, { targetProject: { name: text } },
          ] }] },
          include: { raisedBy: { select: { name: true, nickname: true, deletedAt: true } }, targetDepartment: { select: { name: true } }, targetProject: { select: { name: true } } },
          orderBy: { updatedAt: "desc" },
          take: 15,
        }),
      ])
    : [[], [], [], [], [], []];

  const total = tasks.length + boardItems.length + meetings.length + people.length + projects.length + issues.length;

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="search" />{t("ค้นหา", "Search")}</h1>
      <form action="/search" className="mt-3 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-3 shadow-sm lg:max-w-2xl">
        <Icon name="search" size={19} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          autoFocus
          placeholder={t("ค้นหาชื่อคน งาน โปรเจกต์ หรือปัญหา", "Search people, tasks, projects or issues")}
          aria-label={t("คำค้น", "Search term")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        {query && (
          <Link href="/search" aria-label={t("ล้างคำค้น", "Clear search")} className="cursor-pointer rounded-lg p-2 text-app-text-sub hover:bg-app-accent-soft hover:text-app-accent">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>
      {selectedPerson && <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-app-text">
        <span className="rounded-full bg-app-accent-soft px-3 py-1.5 font-bold">{displayName(selectedPerson)}</span>
        <span className="text-app-text-sub">{t("งานที่ยังไม่เสร็จในโปรเจกต์ที่เป็นสมาชิก", "Unfinished tasks in their projects")}</span>
        <Link href={query ? `/search?q=${encodeURIComponent(query)}` : "/search"} className="cursor-pointer rounded-lg px-2 py-1 font-bold text-app-accent hover:bg-app-accent-soft">{t("ดูทั้งหมด", "Show all")}</Link>
      </div>}

      {!query && !selectedPerson && <p className="mt-4 text-sm text-app-text-sub">{t("พิมพ์คำค้นเพื่อค้นหาทั่วทั้งระบบ", "Type a search term to search the whole system")}</p>}
      {selectedPerson && tasks.length === 0 && <p className="mt-4 text-sm text-app-text-sub">{t("ไม่มีงานที่ยังไม่เสร็จในโปรเจกต์ของคนนี้ที่คุณดูได้", "No visible unfinished tasks in this member's projects")}</p>}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Section icon="person" title={t("คนในแล็บ", "Lab members")} count={people.length}>
          {people.map((member) => <ResultRow key={member.id}
            href={`/search?person=${encodeURIComponent(member.id)}&q=${encodeURIComponent(query || displayName(member))}`}
            icon="person" title={displayName(member)}
            sub={[member.name, ...member.departments.map((item) => item.department.name)].filter(Boolean).join(" · ")} />)}
        </Section>
        <Section icon="checklist" title={t("งาน", "Tasks")} count={tasks.length}>
        {tasks.map((task) => (
          <ResultRow
            key={task.id}
            href={`/tasks/${task.id}`}
            icon="checklist"
            title={task.title}
            sub={`${taskStatus[task.status]} · ${task.project ? task.project.name : t("ทุกฝ่าย", "All departments")}`}
          />
        ))}
        </Section>
        <Section icon="report" title={t("ปัญหาในแล็บ", "Lab issues")} count={issues.length}>
          {issues.map((issue) => <ResultRow key={issue.id} href={`/requests/${issue.id}`} icon="report"
            title={issue.title} sub={[issueStatus[issue.status], displayName(issue.raisedBy), issue.targetDepartment?.name ?? issue.targetProject?.name].filter(Boolean).join(" · ")} />)}
        </Section>
        <Section icon="view_kanban" title={t("โปรเจกต์", "Projects")} count={projects.length}>
          {projects.map((project) => <ResultRow key={project.id} href={`/projects/${project.id}`} icon="view_kanban"
            title={project.name} sub={project.description ?? t("เปิดโปรเจกต์", "Open project")} />)}
        </Section>

        <Section icon="folder_open" title={t("ไฟล์และข้อมูล", "Files & Info")} count={boardItems.length}>
        {boardItems.map((i) => (
          <ResultRow
            key={i.id}
            href={i.departmentId ? `/board/${i.departmentId}` : "/board"}
            icon={i.type === "LINK" ? "link" : "description"}
            title={i.title}
            sub={i.department?.name ?? t("ไฟล์กลาง", "Central files")}
          />
        ))}
        </Section>

        <Section icon="groups" title={t("ประชุม", "Meetings")} count={meetings.length}>
        {meetings.map((m) => (
          <ResultRow
            key={m.id}
            href="/meetings"
            icon="event"
            title={m.title}
            sub={m.meetingAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
          />
        ))}
        </Section>

      </div>

      {query && total === 0 && (
        <p className="mt-6 text-center text-sm text-app-text-sub">
          {t(`ไม่พบผลลัพธ์สำหรับ "${query}"`, `No results for "${query}"`)}
        </p>
      )}
    </div>
  );
}
