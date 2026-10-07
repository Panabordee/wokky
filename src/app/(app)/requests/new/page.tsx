import { PageHeadingArt } from "@/components/page-heading-art";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { projectVisibility } from "@/lib/visibility";
import { createHelpRequest } from "../actions";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  missing: ["กรุณาใส่หัวข้อและเลือกฝ่ายเป้าหมาย", "Please add a title and choose a target department"],
  target: ["ฝ่ายหรือโปรเจกต์นี้ไม่มีแล้ว กรุณาเลือกใหม่", "This department or project is no longer available"],
  length: ["หัวข้อไม่เกิน 200 และรายละเอียดไม่เกิน 10,000 ตัวอักษร", "Use up to 200 characters for the title and 10,000 for details"],
};

export default async function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session) return null;
  const { t } = await getT();
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] : null;

  const [departments, projects] = await Promise.all([
    db.department.findMany({ orderBy: { name: "asc" } }),
    db.project.findMany({ where: projectVisibility(session.user), orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="app-page">
      <h1 className="text-page-title text-app-text worky-illustrated-title"><PageHeadingArt scene="form" />{t("แจ้งปัญหาใหม่", "Report an issue")}</h1>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">{t(...errorMessage)}</p>
      )}

      <form action={createHelpRequest} className="mt-4 flex max-w-2xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
        <div>
          <label className="text-xs font-bold text-app-text-sub">{t("ประเภท", "Type")}</label>
          <div className="mt-1 flex gap-2">
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-app-border bg-app-bg py-2.5 text-sm font-bold text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent-soft has-[:checked]:text-app-accent">
              <input type="radio" name="kind" value="REQUEST" className="sr-only" />
              📨 {t("ขอความช่วยเหลือ", "Request")}
            </label>
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-app-border bg-app-bg py-2.5 text-sm font-bold text-app-text has-[:checked]:border-app-danger has-[:checked]:bg-app-danger-soft has-[:checked]:text-app-danger">
              <input type="radio" name="kind" value="ISSUE" defaultChecked className="sr-only" />
              🚩 {t("แจ้งปัญหา", "Issue")}
            </label>
          </div>
        </div>

        <label htmlFor="request-title" className="text-xs font-bold text-app-text-sub">{t("หัวข้อ *", "Title *")}</label>
        <input
          id="request-title"
          type="text"
          name="title"
          placeholder={t("หัวข้อ", "Title")}
          required
          maxLength={200}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <label htmlFor="request-description" className="text-xs font-bold text-app-text-sub">{t("รายละเอียด", "Details")}</label>
        <textarea
          id="request-description"
          name="description"
          placeholder={t("รายละเอียด (ไม่บังคับ)", "Details (optional)")}
          rows={4}
          maxLength={10000}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />

        <div>
          <label htmlFor="request-department" className="text-xs font-bold text-app-text-sub">{t("ฝ่ายเป้าหมาย *", "Target department *")}</label>
          <select
            id="request-department"
            defaultValue=""
            name="targetDepartmentId"
            required
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          >
            <option value="" disabled>
              {t("เลือกฝ่าย", "Choose a department")}
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="request-project" className="text-xs font-bold text-app-text-sub">{t("เกี่ยวกับโปรเจกต์ (ไม่บังคับ)", "Related project (optional)")}</label>
          <select
            id="request-project"
            name="targetProjectId"
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          >
            <option value="">{t("ไม่ระบุ", "None")}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <SubmitButton pendingText={t("กำลังส่ง...", "Sending...")} className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
          {t("ส่งเรื่อง", "Submit issue")}
        </SubmitButton>
      </form>
    </div>
  );
}
