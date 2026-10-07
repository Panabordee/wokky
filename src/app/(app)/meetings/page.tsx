import { PageHeadingArt } from "@/components/page-heading-art";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { createMeeting, deleteMeeting, deleteMinutes, uploadMinutes, editMeeting, finishMeeting, cancelMeeting } from "./actions";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { canViewMeeting } from "@/lib/meeting-perms";
import { MeetingScopePicker } from "@/components/meeting-scope-picker";
import { DateTimeField } from "@/components/date-time-field";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { SubmitButton } from "@/components/submit-button";
import { SuccessToast } from "@/components/success-toast";
import { EditSummary } from "@/components/edit-toggle";
import { getT } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  past: ["ไม่สามารถนัดประชุมย้อนหลังได้", "Can't schedule a meeting in the past"],
  filetype: ["อนุญาตเฉพาะไฟล์ PDF, Excel (.xls .xlsx) หรือ Word (.doc .docx) เท่านั้น", "Only PDF, Excel (.xls .xlsx), or Word (.doc .docx) files are allowed"],
  flood: ["นัดประชุมถี่เกินไป กรุณารอสักครู่", "You're scheduling meetings too fast — please wait a moment"],
};

const SCOPE_LABEL: Record<string, [string, string]> = {
  ALL: ["ทุกฝ่าย", "All departments"],
  HEADS: ["หัวหน้า+รองหัวหน้าฝ่าย", "Heads + deputy heads"],
  DEPARTMENT: ["ประชุมฝ่าย", "Department meeting"],
};

function fmtDateTime(d: Date, locale: Locale) {
  return d.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium", timeStyle: "short" });
}

function toLocalInputValue(date: Date | null): string {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function MinutesSection({
  meetingId,
  minutes,
  userId,
  t,
}: {
  meetingId: string;
  minutes: { id: string; title: string; uploadedById: string; uploadedBy: { name: string; nickname: string | null } }[];
  userId: string;
  t: (th: string, en: string) => string;
}) {
  return (
    <details className="group mt-2">
      <summary className="inline-flex cursor-pointer select-none list-none items-center gap-1 text-[11px] font-bold text-app-accent [&::-webkit-details-marker]:hidden">
        <Icon name="description" size={14} />
        {t("จดประชุม", "Meeting minutes")} · {minutes.length}
        <Icon name="expand_more" size={14} className="chev" />
      </summary>
      <div className="mt-2 flex flex-col gap-1.5">
        {minutes.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded-xl bg-app-surface-2 px-3 py-2">
            <a href={`/api/meeting-files/${m.id}`} className="min-w-0 flex-1 truncate text-xs font-bold text-app-text hover:text-app-accent">
              {m.title}
            </a>
            <span className="flex-shrink-0 text-[10px] text-app-text-sub">{displayName(m.uploadedBy)}</span>
            {m.uploadedById === userId && (
              <form action={deleteMinutes}>
                <input type="hidden" name="id" value={m.id} />
                <ConfirmSubmit className="text-app-text-sub hover:text-app-danger" ariaLabel={t("ลบไฟล์จดประชุม", "Delete minutes file")}>
                  <Icon name="delete" size={14} />
                </ConfirmSubmit>
              </form>
            )}
          </div>
        ))}
        <form action={uploadMinutes} className="flex flex-col gap-1.5 rounded-xl bg-app-surface-2 p-2.5">
          <input type="hidden" name="meetingId" value={meetingId} />
          <div className="flex gap-2">
            <input
              type="text"
              name="title"
              placeholder={t("ชื่อไฟล์จดประชุม", "Minutes file name")}
              required
              className="min-w-0 flex-1 rounded-lg border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text outline-none"
            />
            <SubmitButton pendingText={t("กำลังอัปโหลด...", "Uploading...")} className="flex-shrink-0 rounded-lg bg-app-accent px-3 py-1.5 text-[11px] font-bold text-app-accent-text">
              {t("อัปโหลด", "Upload")}
            </SubmitButton>
          </div>
          <input
            type="file"
            name="file"
            required
            accept=".pdf,.xls,.xlsx,.doc,.docx"
            className="rounded-lg border border-app-border bg-app-bg px-2 py-1 text-[11px] text-app-text file:mr-2 file:rounded-md file:border-0 file:bg-app-accent-soft file:px-2 file:py-1 file:text-[10px] file:font-bold file:text-app-accent"
          />
          <SuccessToast text={t("อัปโหลดจดประชุมแล้ว", "Minutes uploaded")} />
        </form>
      </div>
    </details>
  );
}

export default async function MeetingsPage({ searchParams }: PageProps<"/meetings">) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session) return null;

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const { t, locale } = await getT();
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] ?? null : null;

  const [departments, meetings] = await Promise.all([
    db.department.findMany({ orderBy: { name: "asc" } }),
    db.meeting.findMany({
      include: {
        minutes: { include: { uploadedBy: true }, orderBy: { createdAt: "desc" } },
        departments: { include: { department: true } },
        createdBy: true,
      },
      orderBy: { meetingAt: "asc" },
    }),
  ]);

  const visible = meetings.filter((m) =>
    canViewMeeting(user, m.scope, m.departments.map((d) => d.departmentId)),
  );
  // Server component renders per-request — wall-clock is stable here
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  // Upcoming = not cancelled AND not finished: in the future, or currently
  // running (started but end time still ahead). Everything else (finished
  // via เสร็จสิ้น, ended naturally, or cancelled) lands in the archive.
  // "จบแล้ว" = cancelled OR end time already passed (natural end หรือกด
  // เสร็จสิ้นก่อนเวลา — endTime เป็นตัวตัดสินเสมอ)
  const finished = (m: { cancelledAt: Date | null; endTime: Date | null }) =>
    m.cancelledAt !== null || (m.endTime !== null && m.endTime.getTime() <= now);
  const upcoming = visible.filter((m) => !finished(m));
  const past = visible.filter(finished);

  const isAdmin = user.orgRole === "PRESIDENT" || user.orgRole === "VICE_PRESIDENT";
  const isDeptEditor = user.orgRole === "DEPT_HEAD" || user.orgRole === "DEPT_VICE_HEAD";

  return (
    <div className="app-page">
      {isAdmin || isDeptEditor ? (
        <details className="group" open={errorMessage ? true : undefined}>
          <summary className="flex cursor-pointer select-none list-none items-center justify-between [&::-webkit-details-marker]:hidden">
            <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="meetings" />{t("ประชุม", "Meetings")}</h1>
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-app-accent text-app-accent-text">
              <Icon name="add" size={22} />
            </span>
          </summary>

          <form action={createMeeting} className="mt-3 flex max-w-3xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-5">
            <input type="text" name="title" placeholder={t("ชื่อการประชุม", "Meeting title")} required className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none" />
            <textarea name="agenda" placeholder={t("วาระการประชุม (ไม่บังคับ)", "Agenda (optional)")} className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none" />
            <input type="text" name="location" placeholder={t("สถานที่ (ไม่บังคับ)", "Location (optional)")} className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none" />
            <DateTimeField name="meetingAt" label={t("เริ่มประชุม", "Start time")} required />
            <DateTimeField name="endTime" label={t("จบ", "End time")} optional />
            <p className="text-[11px] font-bold text-app-text-sub">{t("ประชุมใคร", "Meeting attendees")}</p>
            <MeetingScopePicker isAdmin={isAdmin} departments={departments.map((d) => ({ id: d.id, name: d.name }))} />
            <SubmitButton pendingText={t("กำลังนัด...", "Scheduling...")} className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
              {t("นัดประชุม", "Schedule meeting")}
            </SubmitButton>
          </form>
        </details>
      ) : (
        <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="meetings" />{t("ประชุม", "Meetings")}</h1>
      )}

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      <p className="mt-5 text-sm font-extrabold text-app-text">{t("กำหนดการประชุม", "Meeting schedule")}</p>
      <div className="mt-3 grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {upcoming.map((m) => {
          const canManage =
            isAdmin ||
            m.createdById === session.user.id ||
            (m.scope === "DEPARTMENT" &&
              isDeptEditor &&
              m.departments.length > 0 &&
              m.departments.every((d) => user.departmentIds.includes(d.departmentId)));
          return (
          <div key={m.id} className="hover-lift flex flex-col gap-2 rounded-2xl bg-app-surface px-3.5 py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-app-accent">{fmtDateTime(m.meetingAt, locale)}</p>
                <p className="mt-0.5 text-sm font-bold text-app-text">{m.title}</p>
                {m.location && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-app-text-sub">
                    <Icon name="location_on" size={14} />
                    {m.location}
                  </p>
                )}
                {m.agenda && <p className="mt-1 text-xs text-app-text">{m.agenda}</p>}
                <p className="mt-1">
                  <span className="rounded-full bg-app-surface-2 px-2 py-0.5 text-[11px] font-bold text-app-text-sub">
                    {t(...(SCOPE_LABEL[m.scope] ?? [m.scope, m.scope]))}
                    {m.departments.length > 0 && ` · ${m.departments.map((d) => d.department.name).join(", ")}`}
                  </span>
                </p>
              </div>
              {canManage && (
                <div className="flex flex-shrink-0 items-start gap-1.5">
                  {/* เสร็จสิ้น: ปิดการประชุมและย้ายไปเก็บ */}
                  <form action={finishMeeting}>
                    <SubmitButton className="flex items-center gap-1 rounded-full bg-app-success-soft px-3 py-1.5 text-[11px] font-bold text-app-success">
                      <Icon name="check_circle" size={14} />
                      {t("เสร็จสิ้น", "Finish")}
                    </SubmitButton>
                    <SuccessToast text={t("ปิดประชุมแล้ว", "Meeting closed")} />
                  </form>
                  {/* ยกเลิก: ย้ายไปเก็บพร้อมป้ายยกเลิก (sheet ยืนยันแยกจากลบ) */}
                  <form action={cancelMeeting}>
                    <ConfirmSubmit
                      className="flex items-center gap-1 rounded-full bg-app-surface-2 px-3 py-1.5 text-[11px] font-bold text-app-text-sub hover:bg-app-danger-soft hover:text-app-danger"
                      ariaLabel={t("ยกเลิกประชุม", "Cancel meeting")}
                      title={t("ยกเลิกประชุมนี้?", "Cancel this meeting?")}
                      message={t(
                        "ประชุมจะถูกย้ายไปส่วนที่ผ่านแล้วพร้อมป้าย ยกเลิกแล้ว (ไม่ลบข้อมูล)",
                        "The meeting will move to the past section marked Cancelled (data isn't deleted)",
                      )}
                      confirmLabel={t("ยืนยันยกเลิก", "Confirm cancel")}
                    >
                      <Icon name="event_busy" size={14} />
                      {t("ยกเลิก", "Cancel")}
                    </ConfirmSubmit>
                  </form>
                </div>
              )}
            </div>

            {canManage && !m.cancelledAt && (
              <details className="group">
                <EditSummary label={t("แก้ไขประชุม", "Edit meeting")} />
                <form action={editMeeting} className="mt-2 flex flex-col gap-2 rounded-xl bg-app-surface-2 p-3">
                  <input type="hidden" name="id" value={m.id} />
                  <input
                    type="text"
                    name="title"
                    defaultValue={m.title}
                    required
                    className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
                  />
                  <textarea
                    name="agenda"
                    defaultValue={m.agenda ?? ""}
                    placeholder={t("วาระการประชุม (ไม่บังคับ)", "Agenda (optional)")}
                    className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
                  />
                  <input
                    type="text"
                    name="location"
                    defaultValue={m.location ?? ""}
                    placeholder={t("สถานที่ (ไม่บังคับ)", "Location (optional)")}
                    className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
                  />
                  <DateTimeField name="meetingAt" label={t("เริ่มประชุม", "Start time")} required defaultValue={toLocalInputValue(m.meetingAt)} />
                  <DateTimeField name="endTime" label={t("จบ", "End time")} optional defaultValue={toLocalInputValue(m.endTime)} />
                  <SubmitButton pendingText={t("กำลังบันทึก...", "Saving...")} className="self-start rounded-lg bg-app-accent px-3.5 py-1.5 text-[11px] font-bold text-app-accent-text">
                    {t("บันทึกประชุม", "Save meeting")}
                  </SubmitButton>
                  <SuccessToast text={t("บันทึกการประชุมแล้ว", "Meeting saved")} />
                </form>
              </details>
            )}

            <MinutesSection meetingId={m.id} minutes={m.minutes} userId={session.user.id} t={t} />

            {canManage && (
              <div className="mt-1 flex justify-end border-t border-app-border pt-2">
                <form action={deleteMeeting}>
                  <ConfirmSubmit
                    className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold text-app-text-sub hover:bg-app-danger-soft hover:text-app-danger"
                    ariaLabel={t("ลบการประชุม", "Delete meeting")}
                    title={t("ลบประชุมนี้ถาวร?", "Permanently delete this meeting?")}
                    message={t("ลบประชุมและจดประชุมทั้งหมดของรายการนี้ กู้คืนไม่ได้", "This deletes the meeting and all its minutes — can't be undone")}
                  >
                    <Icon name="delete" size={14} />
                    {t("ลบประชุม", "Delete meeting")}
                  </ConfirmSubmit>
                </form>
              </div>
            )}
          </div>
          );
        })}
        {upcoming.length === 0 && <p className="text-xs text-app-text-sub">{t("ไม่มีการประชุมที่จะถึง", "No upcoming meetings")}</p>}
      </div>

      <details className="group mt-4">
        <summary className="flex cursor-pointer select-none list-none items-center justify-between rounded-2xl bg-app-surface-2 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2 text-sm font-bold text-app-text-sub">
            <Icon name="done_all" size={18} />
            {t("ประชุมที่ผ่านแล้ว", "Past meetings")}
          </span>
          <span className="flex items-center gap-1.5 text-xs font-bold text-app-text-sub">
            {t(`${past.length} รายการ`, `${past.length} items`)}
            <Icon name="expand_more" size={18} className="chev" />
          </span>
        </summary>
        <div className="mt-3 grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {past.map((m) => (
            <div key={m.id} className="flex flex-col gap-2 rounded-2xl bg-app-surface px-3.5 py-3 opacity-70">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-app-text-sub">{fmtDateTime(m.meetingAt, locale)}</p>
                  <p className="mt-0.5 text-sm font-bold text-app-text">
                    {m.title}
                    {m.cancelledAt && (
                      <span className="ml-2 rounded-full bg-app-danger-soft px-2 py-0.5 text-[11px] font-bold text-app-danger">
                        {t("ยกเลิกแล้ว", "Cancelled")}
                      </span>
                    )}
                  </p>
                  <p className="mt-1">
                    <span className="rounded-full bg-app-surface-2 px-2 py-0.5 text-[11px] font-bold text-app-text-sub">
                      {t(...(SCOPE_LABEL[m.scope] ?? [m.scope, m.scope]))}
                      {m.departments.length > 0 && ` · ${m.departments.map((d) => d.department.name).join(", ")}`}
                    </span>
                  </p>
                </div>
              </div>
              <MinutesSection meetingId={m.id} minutes={m.minutes} userId={session.user.id} t={t} />
            </div>
          ))}
          {past.length === 0 && <p className="text-xs text-app-text-sub">{t("ยังไม่มีการประชุมที่ผ่านมา", "No past meetings yet")}</p>}
        </div>
      </details>
    </div>
  );
}
