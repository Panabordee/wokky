import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { taskVisibility, projectVisibility } from "@/lib/visibility";
import { canViewAllTasks, canViewTask } from "@/lib/permissions";
import type { TaskStatus } from "@prisma/client";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";
import { taskDeadlineState } from "@/lib/task-deadline";

type T = (th: string, en: string) => string;

function deadlineBadge(deadline: Date | null, t: T) {
  if (!deadline) return { label: t("ไม่มีกำหนด", "No due date"), cls: "bg-app-surface-2 text-app-text-sub" };
  const { days: diffDays, overdue } = taskDeadlineState(deadline);
  if (overdue) return { label: diffDays === 0 ? t("เลยกำหนดวันนี้", "Overdue today") : t(`เลย ${Math.abs(diffDays)} วัน`, `${Math.abs(diffDays)}d overdue`), cls: "bg-app-danger-soft text-app-danger" };
  if (diffDays <= 3) return { label: diffDays === 0 ? t("วันนี้", "Today") : t(`อีก ${diffDays} วัน`, `${diffDays}d left`), cls: "bg-app-accent-soft text-app-accent" };
  return { label: t(`อีก ${diffDays} วัน`, `${diffDays}d left`), cls: "bg-app-surface-2 text-app-text-sub" };
}

function TaskRow({ title, projectLabel, deadline, status, done, t }: { title: string; projectLabel: string; deadline: Date | null; status: string; done?: boolean; t: T }) {
  const badge = deadlineBadge(deadline, t);
  return (
    <div data-status={status} className="worky-task-row hover-lift flex items-start gap-2.5 rounded-2xl bg-app-surface px-4 py-4">
      {done ? <Icon name="check_circle" size={18} className="text-app-success" /> : null}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-relaxed text-app-text">{title}</p>
        <p className="mt-2 text-xs text-app-text-sub">{projectLabel}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold ${(STATUS_TONE[status] ?? STATUS_TONE.TODO).pill}`}>{status === "DONE" ? t("เสร็จแล้ว", "Done") : status === "IN_PROGRESS" ? t("กำลังทำ", "In progress") : t("ยังไม่เริ่ม", "Not started")}</span>
          {!done && <span className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}>{badge.label}</span>}
        </div>
      </div>
      <Icon name="chevron_right" size={20} className="shrink-0 text-app-text-sub" />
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

const STATUS_TONE: Record<string, { dot: string; pill: string }> = {
  TODO: { dot: "bg-app-warning", pill: "bg-app-warning-soft text-app-warning" },
  IN_PROGRESS: { dot: "bg-app-accent", pill: "bg-app-accent-soft text-app-accent" },
  DONE: { dot: "bg-app-success", pill: "bg-app-success-soft text-app-success" },
};

function StatusSection({
  label,
  status,
  tone,
  tasks,
  projectLabel,
  t,
}: {
  label: string;
  status: TaskStatus;
  tone: { dot: string; pill: string };
  tasks: TaskWithProject[];
  projectLabel: (task: TaskWithProject) => string;
  t: T;
}) {
  return (
    <details data-status={status} className="worky-task-status group rounded-2xl bg-app-bg p-3">
      <summary className="flex cursor-pointer select-none list-none items-center justify-between rounded-xl bg-app-surface px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-app-text">
          <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${tone.dot}`} />
          <Icon name="expand_more" size={19} className="chev text-app-text-sub" />
          {label}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-app-text-sub group-open:hidden">{t("เปิดดู", "Show")}</span>
          <span className="hidden text-[11px] font-semibold text-app-text-sub group-open:inline">{t("ย่อ", "Hide")}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tone.pill}`}>
          {tasks.length} {t("งาน", tasks.length === 1 ? "task" : "tasks")}
        </span>
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        {tasks.map((task) => (
          <Link key={task.id} href={`/tasks/${task.id}`} className="worky-task-link block rounded-2xl">
            <TaskRow title={task.title} projectLabel={projectLabel(task)} deadline={task.deadline} status={task.status} done={task.status === "DONE"} t={t} />
          </Link>
        ))}
        {tasks.length === 0 && <p className="worky-task-empty text-xs text-app-text-sub">{t("ไม่มีงานในสถานะนี้", "No tasks here")}</p>}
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
    <div className="worky-task-columns grid gap-4 lg:grid-cols-3">
      {groups.map(([th, en, status, list]) => (
        <StatusSection key={th} status={status} label={t(th, en)} tone={STATUS_TONE[status]} tasks={list} projectLabel={projectLabel} t={t} />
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
  const viewAllTasks = seeAll;

  const allTasks = await db.task.findMany({
    where: taskVisibility(user),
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

  const projects = await db.project.findMany({ where: projectVisibility(session.user), orderBy: { name: "asc" } });
  const filterProjects = viewAllTasks ? projects : projects.filter((p) => user.projectIds.includes(p.id));

  // Any project member (or admin) can create a task somewhere.
  const canCreate = seeAll || user.projectIds.length > 0;

  return (
    <div className="app-page worky-tasks-page">
      <div className="app-page-header">
        <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="tasks" />{t("งาน", "Tasks")}</h1>
        {canCreate && (
          <Link href="/tasks/new" className="pengu-primary-action inline-flex min-h-10 items-center gap-2 rounded-xl bg-app-accent px-4 text-sm font-bold text-app-accent-text">
            <Icon name="add" size={22} />
            {t("เพิ่มงาน", "Add task")}
          </Link>
        )}
      </div>

      {(viewAllTasks || filterProjects.length > 1) && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {(
            <Link
              href={query ? `/tasks?q=${encodeURIComponent(query)}` : "/tasks"}
              aria-current={!projectFilter ? "page" : undefined}
              data-task-filter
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
              href={`/tasks?project=${p.id}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
              aria-current={projectFilter === p.id ? "page" : undefined}
              data-task-filter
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
          aria-label={t("ค้นหางาน", "Search tasks")}
          defaultValue={query}
          placeholder={t("ค้นหางาน...", "Search tasks...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        {projectFilter && <input type="hidden" name="project" value={projectFilter} />}
        {query && (
          <Link href={projectFilter ? `/tasks?project=${projectFilter}` : "/tasks"} aria-label={t("ล้างคำค้นหา", "Clear search")} className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
        <button type="submit" aria-label={t("ค้นหางาน", "Search tasks")} className="worky-task-search rounded-xl px-3 py-2 text-xs font-bold text-app-accent">{t("ค้นหา", "Search")}</button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm font-semibold text-app-text-sub">{t("พบ", "Showing")} {(projectFilter ? 0 : orgWideTasks.length) + projectTasks.length + publicTasks.length} {t("งาน", "tasks")}{projectFilter && <span> · {filterProjects.find(p => p.id === projectFilter)?.name ?? t("โปรเจกต์ที่เลือก", "Selected project")}</span>}</p>
        {(query || projectFilter) && <Link href="/tasks" className="rounded-lg px-3 py-2 text-xs font-bold text-app-accent hover:bg-app-accent-soft">{t("ล้างตัวกรองทั้งหมด", "Clear all filters")}</Link>}
      </div>
      <div className="mt-5">
        <StatusSections tasks={[...(projectFilter ? [] : orgWideTasks), ...projectTasks, ...publicTasks]} projectLabel={projectLabel} t={t} />
      </div>
    </div>
  );
}
