import { PageHeadingArt } from "@/components/page-heading-art";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { createProject } from "../actions";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, string> = {
  name: "กรุณาใส่ชื่อโปรเจกต์",
};

export default async function NewProjectPage({ searchParams }: PageProps<"/projects/new">) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session) return null;
  const { t } = await getT();
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] ?? null : null;

  const departments = await db.department.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="form" />{t("เริ่มโปรเจกต์ใหม่", "Start a project")}</h1>
      <p className="mt-1 text-xs text-app-text-sub">{t("คุณจะเป็นหัวหน้าโปรเจกต์นี้", "You will lead this project")}</p>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(errorMessage, "Please enter a project name")}
        </p>
      )}

      <form action={createProject} className="mt-4 flex max-w-3xl flex-col gap-4 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
        <div>
          <label htmlFor="project-name" className="text-xs font-bold text-app-text-sub">{t("ชื่อโปรเจกต์ *", "Project name *")}</label>
          <input
            id="project-name"
            type="text"
            name="name"
            required
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          />
        </div>
        <div>
          <label htmlFor="project-description" className="text-xs font-bold text-app-text-sub">{t("รายละเอียด", "Details")}</label>
          <textarea
            id="project-description"
            name="description"
            rows={3}
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          />
        </div>
        <div>
          <label htmlFor="project-headcount" className="text-xs font-bold text-app-text-sub">{t("จำนวนคนที่ต้องการ (ไม่บังคับ)", "Team size (optional)")}</label>
          <input
            id="project-headcount"
            type="number"
            name="desiredHeadcount"
            min={1}
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          />
        </div>
        <div>
          <fieldset className="mt-1.5 flex flex-wrap gap-2">
            <legend className="mb-2 text-xs font-bold text-app-text-sub">{t("ต้องการคนจากฝ่ายไหนบ้าง", "Departments")}</legend>
            {departments.map((d) => (
              <label
                key={d.id}
                className="cursor-pointer rounded-full border border-app-border bg-app-bg px-3.5 py-1.5 text-xs font-bold text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent has-[:checked]:text-app-accent-text"
              >
                <input type="checkbox" name="departmentIds" value={d.id} className="sr-only" />
                {d.name}
              </label>
            ))}
          </fieldset>
        </div>
        <SubmitButton pendingText={t("กำลังสร้าง...", "Creating...")} className="mt-2 self-start rounded-xl bg-app-accent px-5 py-2.5 text-sm font-bold text-app-accent-text">
          {t("สร้างโปรเจกต์", "Create project")}
        </SubmitButton>
      </form>
    </div>
  );
}
