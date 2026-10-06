import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canManageSchedule } from "@/lib/permissions";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { ScheduleClock } from "@/components/schedule-clock";
import { DateTimeField } from "@/components/date-time-field";
import { deleteScheduleEvent, editScheduleEvent } from "./actions";
import { SuccessToast } from "@/components/success-toast";
import { SubmitButton } from "@/components/submit-button";
import { EditSummary } from "@/components/edit-toggle";
import { getT } from "@/lib/i18n";
import { calendarDayKey } from "@/lib/calendar-day-key";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  past: ["ไม่สามารถสร้างหรือแก้ไขกำหนดการย้อนหลังได้", "Can't create or edit a schedule item in the past"],
};

function toLocalInputValue(date: Date | null): string {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function EditForm({
  event,
  t,
}: {
  event: { id: string; title: string; description: string | null; location: string | null; startTime: Date; endTime: Date | null };
  t: (th: string, en: string) => string;
}) {
  return (
    <details className="group mt-2">
      <EditSummary label={t("แก้ไขกำหนดการ", "Edit schedule item")} />
      <form action={editScheduleEvent} className="mt-2 flex flex-col gap-2 rounded-xl bg-app-surface-2 p-3">
        <input type="hidden" name="id" value={event.id} />
        <input
          type="text"
          name="title"
          defaultValue={event.title}
          required
          className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
        />
        <input
          type="text"
          name="location"
          defaultValue={event.location ?? ""}
          placeholder={t("สถานที่ (ไม่บังคับ)", "Location (optional)")}
          className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
        />
        <textarea
          name="description"
          defaultValue={event.description ?? ""}
          placeholder={t("รายละเอียด (ไม่บังคับ)", "Details (optional)")}
          className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
        />
        <DateTimeField name="startTime" label={t("เริ่ม", "Start")} required defaultValue={toLocalInputValue(event.startTime)} />
        <DateTimeField name="endTime" label={t("จบ", "End")} optional defaultValue={toLocalInputValue(event.endTime)} />
        <SubmitButton pendingText={t("กำลังบันทึก...", "Saving...")} className="self-start rounded-lg bg-app-accent px-3.5 py-1.5 text-[11px] font-bold text-app-accent-text">
          {t("บันทึกกำหนดการ", "Save schedule item")}
        </SubmitButton>
        <SuccessToast text={t("บันทึกกำหนดการแล้ว", "Schedule item saved")} />
      </form>
    </details>
  );
}

export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  const { error, day } = await searchParams;
  const dayFilter = typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  const session = await auth();
  if (!session) return null; // proxy already guards this route

  const canManage = canManageSchedule({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] });
  const { t, locale } = await getT();
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] ?? null : null;
  const events = await db.scheduleEvent.findMany({ orderBy: { startTime: "asc" } });

  // เลือกดูเฉพาะวัน: ?day=YYYY-MM-DD → โชว์เฉพาะกิจกรรมของวันนั้น
  const dayFiltered = dayFilter
    ? events.filter((e) => {
        return calendarDayKey(e.startTime) === dayFilter;
      })
    : events;

  // Finished = has an end time already in the past. Ongoing events (no end
  // time yet, or end time still ahead) stay in the main timeline.
  // Server component renders per-request — wall-clock is stable here
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const todayKey = calendarDayKey(new Date(now));
  const active = dayFiltered.filter((e) => !e.endTime || e.endTime.getTime() > now);
  const finished = dayFiltered.filter((e) => e.endTime !== null && e.endTime.getTime() <= now);

  // Group the active timeline by calendar day (active is already sorted by
  // startTime, so same-day events land in adjacent groups naturally).
  const activeGroups: { dateLabel: string; events: typeof active }[] = [];
  for (const event of active) {
    const dateLabel = event.startTime.toLocaleDateString(locale === "en" ? "en-US" : "th-TH", { day: "numeric", month: "long", year: "numeric" });
    const lastGroup = activeGroups[activeGroups.length - 1];
    if (lastGroup && lastGroup.dateLabel === dateLabel) lastGroup.events.push(event);
    else activeGroups.push({ dateLabel, events: [event] });
  }

  return (
    <div className="app-page">
      <div className="app-page-header">
        <h1 className="text-xl font-extrabold text-app-text lg:text-2xl">{t("กำหนดการ", "Schedule")}</h1>
        {canManage && (
          <Link
            href="/schedule/new"
            aria-label={t("เพิ่มกำหนดการ", "Add schedule item")}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-app-accent text-app-accent-text"
          >
            <Icon name="add" size={22} />
          </Link>
        )}
      </div>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      {/* เลือกดูเฉพาะวัน */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Link href="/schedule" className={`flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[11px] font-bold ${!dayFilter ? "border-app-accent bg-app-accent text-app-accent-text" : "border-app-border bg-app-surface text-app-text"}`}>
          {t("ทั้งหมด", "All")}
        </Link>
        <Link href={`/schedule?day=${todayKey}`} className={`flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[11px] font-bold ${dayFilter === todayKey ? "border-app-accent bg-app-accent text-app-accent-text" : "border-app-border bg-app-surface text-app-text"}`}>
          {t("วันนี้", "Today")}
        </Link>
        <form action="/schedule" className="flex items-center gap-1.5 rounded-full border border-app-border bg-app-surface px-3 py-1">
          <Icon name="calendar_month" size={15} className="text-app-text-sub" />
          <input
            type="date"
            name="day"
            aria-label={t("เลือกวันที่", "Choose date")}
            defaultValue={dayFilter ?? ""}
            className="bg-transparent text-[11px] font-bold text-app-text outline-none"
          />
          <button type="submit" className="rounded-full bg-app-accent-soft px-2.5 py-1 text-[10px] font-bold text-app-accent">
            {t("ดู", "View")}
          </button>
        </form>
      </div>

      <div className="mt-5 grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="xl:sticky xl:top-24">
          <ScheduleClock
            events={events.map((e) => ({
              id: e.id,
              title: e.title,
              location: e.location,
              startTime: e.startTime.toISOString(),
              endTime: e.endTime?.toISOString() ?? null,
            }))}
          />
        </div>

        <div className="relative pl-5">
        <div className="absolute bottom-1.5 left-[5px] top-1.5 w-0.5 bg-app-border" />
        {activeGroups.map((group) => (
          <div key={group.dateLabel}>
            <p className="mb-2 text-xs font-extrabold text-app-text-sub">{group.dateLabel}</p>
            {group.events.map((event) => (
              <div key={event.id} className="relative pb-5">
                <div className="absolute -left-5 top-0.5 h-3 w-3 rounded-full border-[3px] border-app-bg bg-app-accent" />
                <div className="rounded-2xl bg-app-surface px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-app-accent">
                        {event.startTime.toLocaleTimeString(locale === "en" ? "en-US" : "th-TH", { timeStyle: "short" })}
                        {event.endTime && ` – ${event.endTime.toLocaleTimeString(locale === "en" ? "en-US" : "th-TH", { timeStyle: "short" })}`}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-app-text">{event.title}</p>
                      {event.location && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-app-text-sub">
                          <Icon name="location_on" size={14} />
                          {event.location}
                        </p>
                      )}
                      {event.description && <p className="mt-1.5 text-sm text-app-text">{event.description}</p>}
                    </div>
                    {canManage && (
                      <form action={deleteScheduleEvent}>
                        <input type="hidden" name="id" value={event.id} />
                        <ConfirmSubmit className="text-app-danger">
                          <Icon name="delete" size={19} />
                        </ConfirmSubmit>
                      </form>
                    )}
                  </div>
                  {canManage && <EditForm event={event} t={t} />}
                </div>
              </div>
            ))}
          </div>
        ))}
        {active.length === 0 && <p className="text-sm text-app-text-sub">{t("ยังไม่มีกำหนดการ", "No schedule items yet")}</p>}
        </div>
      </div>

      {/* Finished events archive — collapsed by default, sits at the bottom
          (ขวาล่าง/ท้ายหน้า) as requested. */}
      <details className="group mt-2">
        <summary className="flex cursor-pointer select-none list-none items-center justify-between rounded-2xl bg-app-surface-2 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2 text-sm font-bold text-app-text-sub">
            <Icon name="done_all" size={18} />
            {t("กำหนดการที่เสร็จสิ้น", "Finished schedule items")}
          </span>
          <span className="flex items-center gap-1.5 text-xs font-bold text-app-text-sub">
            {t(`${finished.length} รายการ`, `${finished.length} items`)}
            <Icon name="expand_more" size={18} className="chev" />
          </span>
        </summary>
        <div className="mt-3 grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {finished.map((event) => (
            <div key={event.id} className="flex items-center justify-between gap-2 rounded-2xl bg-app-surface px-3.5 py-3 opacity-70">
              <div className="min-w-0">
                <p className="text-xs font-bold text-app-text-sub">
                  {event.startTime.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium", timeStyle: "short" })}
                  {event.endTime && ` – ${event.endTime.toLocaleTimeString(locale === "en" ? "en-US" : "th-TH", { timeStyle: "short" })}`}
                </p>
                <p className="mt-0.5 text-sm font-bold text-app-text">{event.title}</p>
                {event.location && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-app-text-sub">
                    <Icon name="location_on" size={14} />
                    {event.location}
                  </p>
                )}
              </div>
              {canManage && (
                <form action={deleteScheduleEvent}>
                  <input type="hidden" name="id" value={event.id} />
                  <ConfirmSubmit  className="text-app-danger">
                    <Icon name="delete" size={18} />
                  </ConfirmSubmit>
                </form>
              )}
            </div>
          ))}
          {finished.length === 0 && <p className="text-xs text-app-text-sub">{t("ยังไม่มีกำหนดการที่เสร็จสิ้น", "No finished schedule items yet")}</p>}
        </div>
      </details>
    </div>
  );
}
