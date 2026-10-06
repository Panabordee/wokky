import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { canManageSchedule } from "@/lib/permissions";
import { createScheduleEvent } from "../actions";
import { DateTimeField } from "@/components/date-time-field";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

export default async function NewScheduleEventPage() {
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  if (!canManageSchedule({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) redirect("/schedule");
  const { t } = await getT();

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl">{t("เพิ่มกำหนดการ", "Add schedule item")}</h1>

      <form action={createScheduleEvent} className="mt-4 flex max-w-3xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
        <label htmlFor="schedule-title" className="text-xs font-bold text-app-text-sub">{t("ชื่อกิจกรรม *", "Activity name *")}</label>
        <input
          id="schedule-title"
          type="text"
          name="title"
          placeholder={t("ชื่อกิจกรรม เช่น ลงทะเบียน", "Activity name, e.g. Registration")}
          required
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <DateTimeField name="startTime" label={t("เริ่ม", "Start")} required />
        <DateTimeField name="endTime" label={t("สิ้นสุด", "End")} optional />
        <label htmlFor="schedule-location" className="text-xs font-bold text-app-text-sub">{t("สถานที่", "Location")}</label>
        <input
          id="schedule-location"
          type="text"
          name="location"
          placeholder={t("สถานที่ (ไม่บังคับ)", "Location (optional)")}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <label htmlFor="schedule-description" className="text-xs font-bold text-app-text-sub">{t("รายละเอียด", "Details")}</label>
        <textarea
          id="schedule-description"
          name="description"
          placeholder={t("รายละเอียด (ไม่บังคับ)", "Details (optional)")}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <SubmitButton pendingText={t("กำลังเพิ่ม...", "Adding...")} className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
          {t("เพิ่ม", "Add")}
        </SubmitButton>
      </form>
    </div>
  );
}
