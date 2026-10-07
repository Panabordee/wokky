import { PageHeadingArt } from "@/components/page-heading-art";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canViewAllTasks } from "@/lib/permissions";
import { createTask } from "../actions";
import { DateTimeField } from "@/components/date-time-field";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  project: ["กรุณาเลือกโปรเจกต์ (ต้องเป็นสมาชิกของโปรเจกต์นั้น)", "Please choose a project (you must be a member of it)"],
  flood: ["สร้างงานถี่เกินไป กรุณารอสักครู่", "Creating tasks too fast — please wait a moment"],
};

export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const { error, projectId: preselectedProjectId } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t } = await getT();

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const isAdmin = canViewAllTasks(user);
  const myProjects = await db.project.findMany({
    where: isAdmin ? {} : { id: { in: user.projectIds } },
    orderBy: { name: "asc" },
  });

  if (!isAdmin && myProjects.length === 0) redirect("/projects");

  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] : null;
  const preselect = typeof preselectedProjectId === "string" ? preselectedProjectId : "";

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="form" />{t("เพิ่มงานใหม่", "Add a new task")}</h1>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      <form action={createTask} className="mt-4 flex max-w-3xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
        <label htmlFor="task-title" className="text-xs font-bold text-app-text-sub">{t("ชื่องาน *", "Task title *")}</label>
        <input
          id="task-title"
          type="text"
          name="title"
          placeholder={t("ชื่องาน", "Task title")}
          required
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <label htmlFor="task-description" className="text-xs font-bold text-app-text-sub">{t("รายละเอียด (ไม่บังคับ)", "Details (optional)")}</label>
        <textarea
          id="task-description"
          name="description"
          placeholder={t("รายละเอียด (ไม่บังคับ)", "Details (optional)")}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <DateTimeField name="deadline" label={t("กำหนดส่ง", "Due date")} optional />
        <div>
          <label htmlFor="task-project" className="text-xs font-bold text-app-text-sub">{t("โปรเจกต์ *", "Project *")}</label>
          <select
            id="task-project"
            name="projectId"
            required
            defaultValue={preselect}
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          >
            <option value="" disabled>
              {t("เลือกโปรเจกต์", "Choose a project")}
            </option>
            {isAdmin && <option value="all">{t("ทุกฝ่าย (งานส่วนกลาง)", "All departments (org-wide task)")}</option>}
            {myProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <SubmitButton
          pendingText={t("กำลังสร้าง...", "Creating...")}
          className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text"
        >
          {t("สร้างงาน", "Create task")}
        </SubmitButton>
      </form>
    </div>
  );
}
