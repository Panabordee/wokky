import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canViewAllTasks, canViewTask } from "@/lib/permissions";
import type { TaskStatus } from "@prisma/client";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";

type T = (th: string, en: string) => string;

function deadlineBadge(deadline: Date | null, t: T) {
  if (!deadline) return { label: t("ไม่มีกำหนด", "No due date"), cls: "bg-app-surface-2 text-app-text-sub" };
  const diffDays = Math.round((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: t(`เลย ${Math.abs(diffDays)} วัน`, `${Math.abs(diffDays)}d overdue`), cls: "bg-app-danger-soft text-app-danger" };
  if (diffDays <= 3) return { label: diffDays === 0 ? t("วันนี้", "Today") : t(`อีก ${diffDays} วัน`, `${diffDays}d left`), cls: "bg-app-accent-soft text-app-accent" };
  return { label: t(`อีก ${diffDays} วัน`, `${diffDays}d left`), cls: "bg-app-surface-2 text-app-text-sub" };
}

function TaskRow({ title, projectLabel, deadline, done, t }: { title: string; projectLabel: string; deadline: Date | null; done?: boolean; t: T }) {
  const badge = deadlineBadge(deadline, t);
  return (
    <div className={`hover-lift flex items-center gap-2.5 rounded-2xl bg-app-surface px-3.5 py-3 ${done ? "opacity-70" : ""}`}>
      {done ? <Icon name="check_circle" size={18} className="text-app-success" /> : null}
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-bold text-app-text ${done ? "line-through" : ""}`}>{title}</p>
        <p className="mt-0.5 text-xs text-app-text-sub">{projectLabel}</p>
      </div>
      {!done && <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}>{badge.label}</span>}
    </div>
  );
}

type TaskWithProject = {
  id: string;
  title: string;
  deadline: Date | null;
  status: string;
  project: { id: string; name: string } | null;
};

function GroupSection({ title, count, t, children }: { title: string; count: number; t: T; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-app-border bg-app-surface p-3.5 shadow-sm lg:p-4">
      <div className="flex items-center justify-between border-b border-app-border pb-3">
        <span className="text-sm font-extrabold text-app-text">{title}</span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-app-text-sub">
          {count} {t("งาน", "tasks")}
        </span>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

const STATUS_TONE: Record<string, { dot: string; pill: string }> = {
  TODO: { dot: "bg-app-warning", pill: "bg-app-warning-soft text-app-warning" },
  IN_PROGRESS: { dot: "bg-app-accent", pill: "bg-app-accent-soft text-app-accent" },
  DONE: { dot: "bg-app-success", pill: "bg-app-success-soft text-app-success" },
};

function StatusSection({
  label,
  tone,
  tasks,
  projectLabel,
  t,
}: {
  label: string;
  tone: { dot: string; pill: string };
  tasks: TaskWithProject[];
  projectLabel: (task: TaskWithProject) => string;
  t: T;
}) {
  return (
    <details className="group rounded-2xl bg-app-bg p-2" open={tasks.length > 0 ? true : undefined}>
      <summary className="flex cursor-pointer select-none list-none items-center justify-between rounded-xl bg-app-surface px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-app-text">
          <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${tone.dot}`} />
          <Icon name="expand_more" size={19} className="chev text-app-text-sub" />
          {label}
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tone.pill}`}>
          {tasks.length} {t("งาน", "tasks")}
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        {tasks.map((task) => (
          <Link key={task.id} href={`/tasks/${task.id}`}>
            <TaskRow title={task.title} projectLabel={projectLabel(task)} deadline={task.deadline} done={task.status === "DONE"} t={t} />
          </Link>
        ))}
        {tasks.length === 0 && <p className="text-xs text-app-text-sub">{t("ไม่มีงาน", "No tasks")}</p>}
      </div>
    </details>
  );
}

function StatusSections({ tasks, projectLabel, t }: { tasks: TaskWithProject[]; projectLabel: (task: TaskWithProject) => string; t: T }) {
  const groups: [string, string, TaskStatus, TaskWithProject[]][] = [
    ["ยังไม่เริ่ม", "Not started", "TODO", tasks.filter((task) => task.status === "TODO")],
    ["กำลังทำ", "In progress", "IN_PROGRESS", tasks.filter((task) => task.status === "IN_PROGRESS")],
    ["เสร็จแล้ว", "Done", "DONE", tasks.filter((task) => task.status === "DONE")],
  ];
  return (
    <div className="grid gap-2">
      {groups.map(([th, en, status, list]) => (
        <StatusSection key={th} label={t(th, en)} tone={STATUS_TONE[status]} tasks={list} projectLabel={projectLabel} t={t} />
      ))}
    </div>
  );
}

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const { project: projectFilterRaw, q } = await searchParams;
  const projectFilter = typeof projectFilterRaw === "string" ? projectFilterRaw : null;
  const query = typeof q === "string" ? q.trim() : "";

  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t } = await getT();

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const seeAll = canViewAllTasks(user);
  // A member with no project memberships at all views everything read-only,
  // same as an admin would (see permissions.ts canViewTask).
  const viewAllTasks = seeAll || user.projectIds.length === 0;

  const allTasks = await db.task.findMany({
    where: viewAllTasks
      ? {}
      : { OR: [{ projectId: null }, { isPublic: true }, { projectId: { in: user.projectIds } }] },
    include: { project: true },
    orderBy: { deadline: "asc" },
  });

  const visibleTasks = allTasks.filter((task) => canViewTask(user, { projectId: task.projectId, isPublic: task.isPublic }));

  const searchMatch = (task: (typeof allTasks)[number]) =>
    !query || task.title.toLowerCase().includes(query.toLowerCase()) || (task.description ?? "").toLowerCase().includes(query.toLowerCase());

  const myProjectIds = new Set(user.projectIds);
  const orgWideTasks = visibleTasks.filter((t) => t.project === null && searchMatch(t));
  const projectTasks = visibleTasks
    .filter((t) => t.project !== null && (viewAllTasks || myProjectIds.has(t.projectId as string)) && searchMatch(t))
    .filter((t) => !projectFilter || t.projectId === projectFilter);
  // Public tasks from projects I'm not in — view-only section.
  const publicTasks = visibleTasks
    .filter((t) => !viewAllTasks && t.isPublic && t.project !== null && !myProjectIds.has(t.projectId as string) && searchMatch(t))
    .filter((t) => !projectFilter || t.projectId === projectFilter);

  const projectLabel = (task: TaskWithProject) => task.project?.name ?? t("ทุกฝ่าย", "All departments");

  const projects = await db.project.findMany({ orderBy: { name: "asc" } });
  const filterProjects = viewAllTasks ? projects : projects.filter((p) => user.projectIds.includes(p.id));

  // Any project member (or admin) can create a task somewhere.
  const canCreate = seeAll || user.projectIds.length > 0;

  return (
    <div className="app-page">
      <div className="app-page-header">
        <h1 className="text-xl font-extrabold text-app-text lg:text-2xl">{t("งาน", "Tasks")}</h1>
        {canCreate && (
          <Link href="/tasks/new" className="flex h-9 w-9 items-center justify-center rounded-full bg-app-accent text-app-accent-text">
            <Icon name="add" size={22} />
          </Link>
        )}
      </div>

      {(viewAllTasks || filterProjects.length > 1) && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {viewAllTasks && (
            <Link
              href="/tasks"
              className={`flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                !projectFilter ? "border-app-accent bg-app-accent text-app-accent-text" : "border-app-border bg-app-surface text-app-text"
              }`}
            >
              {t("ทั้งหมด", "All")}
            </Link>
          )}
          {filterProjects.map((p) => (
            <Link
              key={p.id}
              href={`/tasks?project=${p.id}`}
              className={`flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                projectFilter === p.id ? "border-app-accent bg-app-accent text-app-accent-text" : "border-app-border bg-app-surface text-app-text"
              }`}
            >
              {p.name}
            </Link>
          ))}
        </div>
      )}

      <form action="/tasks" className="mt-3 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-2.5 shadow-sm lg:max-w-2xl">
        <Icon name="search" size={18} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={t("ค้นหางาน...", "Search tasks...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        {projectFilter && <input type="hidden" name="project" value={projectFilter} />}
        {query && (
          <Link href={projectFilter ? `/tasks?project=${projectFilter}` : "/tasks"} className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <GroupSection title={t("งานทั้งหมด", "All tasks")} count={orgWideTasks.length} t={t}>
          <StatusSections tasks={orgWideTasks} projectLabel={projectLabel} t={t} />
        </GroupSection>

        <GroupSection title={t("งานในโปรเจกต์ของฉัน", "My project tasks")} count={projectTasks.length} t={t}>
          <StatusSections tasks={projectTasks} projectLabel={projectLabel} t={t} />
        </GroupSection>

        {publicTasks.length > 0 && (
          <GroupSection title={t("งานสาธารณะ (โปรเจกต์อื่น)", "Public tasks (other projects)")} count={publicTasks.length} t={t}>
            <StatusSections tasks={publicTasks} projectLabel={projectLabel} t={t} />
          </GroupSection>
        )}
      </div>
    </div>
  );
}
