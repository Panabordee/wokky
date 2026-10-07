import { PageHeadingArt } from "@/components/page-heading-art";
import Image from "next/image";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES, canDeleteTask, canEditTask, canViewTask } from "@/lib/permissions";
import { isProjectLead } from "@/lib/project-permissions";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { updateTaskStatus, updateTaskDeadline, addComment, deleteComment, deleteTask, toggleTaskPublic } from "../actions";
import { ISSUE_TAG } from "@/lib/task-tags";
import { DateTimeField } from "@/components/date-time-field";
import { ToggleSwitch } from "@/components/toggle-switch";
import { SubmitButton } from "@/components/submit-button";
import { SuccessToast } from "@/components/success-toast";
import { EditSummary } from "@/components/edit-toggle";
import { ProfileNameButton } from "@/components/profile-name-button";
import { getT } from "@/lib/i18n";
import type { TaskStatus } from "@prisma/client";

const STATUS_OPTIONS: {
  value: TaskStatus;
  th: string;
  en: string;
  icon: string;
  soft: string;
  solid: string;
}[] = [
  { value: "TODO", th: "ยังไม่เริ่ม", en: "Not started", icon: "radio_button_unchecked", soft: "bg-app-surface-2 text-app-text-sub", solid: "bg-app-text-sub text-app-bg" },
  { value: "IN_PROGRESS", th: "กำลังทำ", en: "In progress", icon: "autorenew", soft: "bg-app-accent-soft text-app-accent", solid: "bg-app-accent text-app-accent-text" },
  { value: "DONE", th: "เสร็จแล้ว", en: "Done", icon: "check_circle", soft: "bg-app-success-soft text-app-success", solid: "bg-app-success text-app-success-text" },
];

const ERROR_MESSAGES: Record<string, [string, string]> = {
  flood: ["ส่งข้อความถี่เกินไป กรุณารอสักครู่แล้วลองอีกครั้ง", "Sending too fast — please wait a moment and try again"],
  duplicate: ["ห้ามส่งข้อความซ้ำ", "Duplicate message not allowed"],
  filetype: ["อนุญาตเฉพาะไฟล์ PDF, Excel (.xls .xlsx) หรือ Word (.doc .docx) เท่านั้น", "Only PDF, Excel (.xls .xlsx), or Word (.doc .docx) files are allowed"],
  filesize: ["ไฟล์ใหญ่เกินไป ขนาดไม่เกิน 10MB", "File too large — must be under 10MB"],
};

function toLocalInputValue(date: Date | null): string {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// A hidden <input type="file"> triggered by a visible "+" button (via
// <label>) — no JS needed, and the file input no longer eats space in the
// layout until someone actually wants to attach something.
async function FileAttachButton({ id }: { id: string }) {
  const { t } = await getT();
  return (
    <>
      <input
        type="file"
        id={id}
        name="file"
        accept=".pdf,.xls,.xlsx,.doc,.docx"
        className="hidden"
      />
      <label
        htmlFor={id}
        title={t("แนบไฟล์ (PDF / Excel / Word ไม่เกิน 10MB)", "Attach a file (PDF / Excel / Word, up to 10MB)")}
        className="flex h-[42px] w-[42px] flex-shrink-0 cursor-pointer items-center justify-center rounded-xl bg-app-surface-2 text-app-text-sub"
      >
        <Icon name="add" size={20} />
      </label>
    </>
  );
}

export default async function TaskDetailPage({ params, searchParams }: PageProps<"/tasks/[id]">) {
  const { id } = await params;
  const { error, cq, iq } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t, locale } = await getT();

  const task = await db.task.findUnique({
    where: { id },
    include: {
      project: { include: { members: { where: { role: "LEAD" }, select: { userId: true } } } },
      comments: { include: { author: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!task) notFound();

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canViewTask(user, { projectId: task.projectId, isPublic: task.isPublic })) notFound();
  const canEdit = canEditTask(user, { projectId: task.projectId, isPublic: task.isPublic });
  const leadOfProject = task.project
    ? isProjectLead(session.user.id, { createdById: task.project.createdById, leadUserIds: task.project.members.map((m) => m.userId) })
    : false;
  const canDelete = canDeleteTask(user, { projectId: task.projectId, isPublic: task.isPublic }, leadOfProject);
  const canTogglePublic = canEdit;
  const isAdmin = ADMIN_ROLES.includes(user.orgRole);
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] : null;

  // Issue reports are TaskComments tagged with ISSUE_TAG (see ../actions) —
  // split them out into their own section instead of a parallel model.
  const commentQuery = (typeof cq === "string" ? cq : "").trim().toLowerCase();
  const issueQuery = (typeof iq === "string" ? iq : "").trim().toLowerCase();
  const normalComments = task.comments
    .filter((c) => !c.content.startsWith(ISSUE_TAG))
    .filter((c) => !commentQuery || c.content.toLowerCase().includes(commentQuery) || displayName(c.author).toLowerCase().includes(commentQuery));
  const issueComments = task.comments
    .filter((c) => c.content.startsWith(ISSUE_TAG))
    .map((c) => ({ ...c, content: c.content.slice(ISSUE_TAG.length) }))
    .filter((c) => !issueQuery || c.content.toLowerCase().includes(issueQuery) || displayName(c.author).toLowerCase().includes(issueQuery));

  return (
    <div className="app-page">
      <div className="mx-auto max-w-6xl rounded-[22px] border border-app-border bg-app-surface p-5 shadow-sm lg:p-6">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="tasks" />{task.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-app-text-sub">
              {!task.project ? (
                t("ทุกฝ่าย", "All departments")
              ) : (
                <span className="rounded-full bg-app-surface-2 px-2 py-0.5 text-[11px] font-bold text-app-text">{task.project.name}</span>
              )}
              {task.isPublic && (
                <span className="rounded-full bg-app-accent-soft px-2 py-0.5 text-[11px] font-bold text-app-accent">
                  {t("สาธารณะ", "Public")}
                </span>
              )}
            </p>
          </div>
          {canDelete && (
            <form action={deleteTask}>
              <input type="hidden" name="taskId" value={task.id} />
              <ConfirmSubmit className="flex-shrink-0 rounded-xl p-1.5 text-app-danger hover:bg-app-danger-soft" ariaLabel={t("ลบงาน", "Delete task")}>
                <Icon name="delete" size={20} />
              </ConfirmSubmit>
            </form>
          )}
        </div>

        {canTogglePublic && task.project && (
          <form action={toggleTaskPublic} className="mt-3">
            <input type="hidden" name="taskId" value={task.id} />
            <ToggleSwitch checked={task.isPublic} label={t("สาธารณะ (ให้ฝ่ายอื่นดูได้)", "Public (visible to other departments)")} />
            <SuccessToast text={task.isPublic ? t("เปิดเป็นสาธารณะแล้ว", "Made public") : t("ปิดการมองเห็นสาธารณะแล้ว", "Made private")} />
          </form>
        )}
        {task.description && <p className="mt-3 whitespace-pre-wrap text-sm text-app-text">{task.description}</p>}

        <div className="mt-3.5 flex gap-2">
          {STATUS_OPTIONS.map((opt) => {
            const isCurrent = task.status === opt.value;
            const cls = `flex w-full items-center justify-center gap-1 rounded-full py-2 text-[11px] font-bold ${
              isCurrent ? opt.solid : opt.soft
            } ${!canEdit ? "opacity-50 cursor-not-allowed" : ""}`;
            return (
              <form key={opt.value} action={updateTaskStatus} className="flex-1">
                <input type="hidden" name="taskId" value={task.id} />
                <input type="hidden" name="status" value={opt.value} />
                {isCurrent || !canEdit ? (
                  <button type="submit" disabled className={cls}>
                    <Icon name={opt.icon} size={14} />
                    {t(opt.th, opt.en)}
                  </button>
                ) : (
                  <ConfirmSubmit
                    className={cls}
                    tone="accent"
                    icon={opt.icon}
                    title={t(`เปลี่ยนสถานะเป็น "${opt.th}"?`, `Change status to "${opt.en}"?`)}
                    message={t(`งาน "${task.title}" จะถูกเปลี่ยนสถานะ`, `The task "${task.title}" will change status`)}
                    confirmLabel={t("ยืนยัน", "Confirm")}
                  >
                    <Icon name={opt.icon} size={14} />
                    {t(opt.th, opt.en)}
                  </ConfirmSubmit>
                )}
              </form>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl bg-app-surface-2 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-bold text-app-text-sub">
            <Icon name="event" size={15} />
            {t("กำหนดส่ง", "Due")}:{" "}
            {task.deadline
              ? task.deadline.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium", timeStyle: "short" })
              : t("ยังไม่ได้กำหนด", "Not set")}
          </p>
          {canEdit && (
            <details className="group mt-2">
              <EditSummary label={t("แก้ไขกำหนดส่ง", "Edit due date")} />
              <form action={updateTaskDeadline} className="mt-2 flex flex-col gap-2">
                <input type="hidden" name="taskId" value={task.id} />
                <DateTimeField name="deadline" label={t("กำหนดส่ง", "Due date")} optional defaultValue={toLocalInputValue(task.deadline)} />
                <SubmitButton className="self-start rounded-xl bg-app-accent-soft px-3.5 py-1.5 text-xs font-bold text-app-accent">
                  {t("บันทึกกำหนดส่ง", "Save due date")}
                </SubmitButton>
                <SuccessToast text={t("บันทึกกำหนดส่งแล้ว", "Due date saved")} />
              </form>
            </details>
          )}
        </div>

        {errorMessage && (
          <p className="mt-3 rounded-xl bg-app-danger-soft px-3.5 py-2.5 text-xs font-bold text-app-danger ring-1 ring-app-danger">
            {t(...errorMessage)}
          </p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <details className="group rounded-2xl bg-app-surface-2 p-3.5" open={commentQuery ? true : undefined}>
            <summary className="flex cursor-pointer select-none list-none items-center justify-between [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-1.5 text-xs font-bold text-app-text-sub">
                <Icon name="chat_bubble" size={16} />
                {t("ความเห็น", "Comments")} · {normalComments.length}
              </span>
              <Icon name="expand_more" size={18} className="chev text-app-text-sub" />
            </summary>

            <form action={`/tasks/${task.id}`} className="mt-3 flex items-center gap-2 rounded-xl bg-app-bg px-3 py-2">
              <Icon name="search" size={16} className="text-app-text-sub" />
              <input
                type="search"
                name="cq"
                defaultValue={commentQuery}
                placeholder={t("ค้นหาความเห็น...", "Search comments...")}
                className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
              />
              {issueQuery && <input type="hidden" name="iq" value={issueQuery} />}
            </form>

            <div className="mt-2.5 flex flex-col gap-2.5">
              {normalComments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2">
                  <div className="h-[26px] w-[26px] flex-shrink-0 overflow-hidden rounded-full bg-app-surface">
                    <Image
                      src={comment.author.avatarUrl ? `/api/avatars/${comment.author.id}` : "/brand/pengu-avatar.png"}
                      alt=""
                      width={26}
                      height={26}
                      unoptimized={!!comment.author.avatarUrl}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-app-text">
                      <ProfileNameButton
                        displayedName={displayName(comment.author)}
                        name={comment.author.name}
                        nickname={comment.author.nickname}
                        studentId={comment.author.studentId}
                        avatarUrl={comment.author.avatarUrl}
                        userId={comment.author.id}
                      />{" "}
                      <span className="font-medium text-app-text-sub">
                        · {comment.createdAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-app-text">{comment.content}</p>
                    {comment.fileUrl && (
                      <a
                        href={`/api/comment-files/${comment.id}`}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-app-surface px-2 py-1 text-[11px] font-bold text-app-accent hover:bg-app-accent-soft"
                      >
                        <Icon name="attach_file" size={13} />
                        {t("ไฟล์แนบ", "Attachment")}
                      </a>
                    )}
                  </div>
                  {(comment.authorId === session.user.id || isAdmin) && (
                    <form action={deleteComment} className="flex-shrink-0">
                      <input type="hidden" name="commentId" value={comment.id} />
                      <input type="hidden" name="taskId" value={task.id} />
                      <ConfirmSubmit className="rounded-lg p-1 text-app-text-sub hover:bg-app-danger-soft hover:text-app-danger" ariaLabel={t("ลบความเห็น", "Delete comment")}>
                        <Icon name="delete" size={16} />
                      </ConfirmSubmit>
                    </form>
                  )}
                </div>
              ))}
              {normalComments.length === 0 && (
                <p className="text-sm text-app-text-sub">{commentQuery ? t("ไม่พบความเห็นที่ตรงกับคำค้นหา", "No comments match your search") : t("ยังไม่มีความคิดเห็น", "No comments yet")}</p>
              )}
            </div>

            <form action={addComment} className="mt-3 flex flex-col gap-2">
              <input type="hidden" name="taskId" value={task.id} />
              <input type="hidden" name="kind" value="comment" />
              <div className="flex gap-2">
                <input
                  type="text"
                  name="content"
                  placeholder={t("แสดงความเห็น...", "Write a comment...")}
                  className="flex-1 rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
                />
                <FileAttachButton id={`comment-file-${task.id}`} />
                <SubmitButton
                  pendingText=""
                  ariaLabel={t("ส่งความเห็น", "Send comment")}
                  className="flex w-[42px] flex-shrink-0 items-center justify-center rounded-xl bg-app-accent text-app-accent-text"
                >
                  <Icon name="send" size={18} />
                </SubmitButton>
              </div>
            </form>
          </details>

          <details className="group rounded-2xl bg-app-surface-2 p-3.5" open={issueQuery ? true : undefined}>
            <summary className="flex cursor-pointer select-none list-none items-center justify-between [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-1.5 text-xs font-bold text-app-danger">
                {t("🚩 แจ้งปัญหา", "🚩 Report issue")} · {issueComments.length}
              </span>
              <Icon name="expand_more" size={18} className="chev text-app-text-sub" />
            </summary>

            <form action={`/tasks/${task.id}`} className="mt-3 flex items-center gap-2 rounded-xl bg-app-bg px-3 py-2">
              <Icon name="search" size={16} className="text-app-text-sub" />
              <input
                type="search"
                name="iq"
                defaultValue={issueQuery}
                placeholder={t("ค้นหาปัญหา...", "Search issues...")}
                className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
              />
              {commentQuery && <input type="hidden" name="cq" value={commentQuery} />}
            </form>

            <div className="mt-2.5 flex flex-col gap-2.5">
              {issueComments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2">
                  <div className="h-[26px] w-[26px] flex-shrink-0 overflow-hidden rounded-full bg-app-surface">
                    <Image
                      src={comment.author.avatarUrl ? `/api/avatars/${comment.author.id}` : "/brand/pengu-avatar.png"}
                      alt=""
                      width={26}
                      height={26}
                      unoptimized={!!comment.author.avatarUrl}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-app-text">
                      <ProfileNameButton
                        displayedName={displayName(comment.author)}
                        name={comment.author.name}
                        nickname={comment.author.nickname}
                        studentId={comment.author.studentId}
                        avatarUrl={comment.author.avatarUrl}
                        userId={comment.author.id}
                      />{" "}
                      <span className="font-medium text-app-text-sub">
                        · {comment.createdAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-app-text">{comment.content}</p>
                    {comment.fileUrl && (
                      <a
                        href={`/api/comment-files/${comment.id}`}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-app-surface px-2 py-1 text-[11px] font-bold text-app-accent hover:bg-app-accent-soft"
                      >
                        <Icon name="attach_file" size={13} />
                        {t("ไฟล์แนบ", "Attachment")}
                      </a>
                    )}
                  </div>
                  {(comment.authorId === session.user.id || isAdmin) && (
                    <form action={deleteComment} className="flex-shrink-0">
                      <input type="hidden" name="commentId" value={comment.id} />
                      <input type="hidden" name="taskId" value={task.id} />
                      <ConfirmSubmit className="rounded-lg p-1 text-app-text-sub hover:bg-app-danger-soft hover:text-app-danger" ariaLabel={t("ลบปัญหา", "Delete issue")}>
                        <Icon name="delete" size={16} />
                      </ConfirmSubmit>
                    </form>
                  )}
                </div>
              ))}
              {issueComments.length === 0 && (
                <p className="text-sm text-app-text-sub">{issueQuery ? t("ไม่พบปัญหาที่ตรงกับคำค้นหา", "No issues match your search") : t("ยังไม่มีปัญหาที่แจ้ง", "No issues reported yet")}</p>
              )}
            </div>

            <form action={addComment} className="mt-3 flex flex-col gap-2">
              <input type="hidden" name="taskId" value={task.id} />
              <input type="hidden" name="kind" value="issue" />
              <div className="flex gap-2">
                <input
                  type="text"
                  name="content"
                  placeholder={t("อธิบายปัญหาที่เจอ...", "Describe the issue...")}
                  className="flex-1 rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
                />
                <FileAttachButton id={`issue-file-${task.id}`} />
                <SubmitButton
                  pendingText=""
                  ariaLabel={t("ส่งแจ้งปัญหา", "Send issue report")}
                  className="flex w-[42px] flex-shrink-0 items-center justify-center rounded-xl bg-app-danger text-app-danger-text"
                >
                  <Icon name="send" size={18} />
                </SubmitButton>
              </div>
            </form>
          </details>
        </div>
      </div>
    </div>
  );
}
