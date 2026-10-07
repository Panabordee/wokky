import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { issueVisibility } from "@/lib/visibility";
import { ADMIN_ROLES } from "@/lib/permissions";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";
import { IssueResponseForm } from "@/components/issue-response-form";

const STATUS_LABEL: Record<string, [string, string]> = {
  OPEN: ["รอรับเรื่อง", "Awaiting response"], IN_PROGRESS: ["รับเรื่องแล้ว", "In progress"],
  RESOLVED: ["แก้ไขแล้ว", "Resolved"], DECLINED: ["ไม่รับเรื่อง", "Declined"],
};
const STATUS_CLS: Record<string, string> = {
  OPEN: "bg-app-warning-soft text-app-warning", IN_PROGRESS: "bg-app-accent-soft text-app-accent",
  RESOLVED: "bg-app-success-soft text-app-success", DECLINED: "bg-app-surface-2 text-app-text-sub",
};
const ERRORS: Record<string, [string, string]> = {
  note: ["ใส่รายละเอียดการตอบรับ (ไม่เกิน 5,000 ตัวอักษร)", "Add response details (up to 5,000 characters)"],
  due: ["เลือกกำหนดเสร็จที่ถูกต้องและอยู่ในอนาคต", "Choose a valid future completion time"],
  status: ["เลือกสถานะที่ถูกต้อง", "Choose a valid status"],
  conflict: ["มีคนอัปเดตเรื่องนี้แล้ว ตรวจข้อมูลล่าสุดแล้วส่งอีกครั้ง", "This issue was updated. Review the latest response and submit again"],
};

export default async function RequestDetailPage({ params, searchParams }: PageProps<"/requests/[id]">) {
  const { id } = await params;
  const { error, saved } = await searchParams;
  const session = await auth();
  if (!session) return null;
  const { t, locale } = await getT();
  const request = await db.helpRequest.findFirst({ where: { AND: [{ id }, issueVisibility(session.user)] }, include: {
    raisedBy: true, targetDepartment: true, targetProject: true,
    updates: { include: { author: true }, orderBy: { createdAt: "desc" } },
  } });
  if (!request) notFound();
  const isTargetMember = request.targetDepartmentId ? Boolean(await db.userDepartment.findUnique({
    where: { userId_departmentId: { userId: session.user.id, departmentId: request.targetDepartmentId } },
  })) : false;
  const canAct = ADMIN_ROLES.includes(session.user.orgRole) || isTargetMember;
  const formatDate = (date: Date) => date.toLocaleString(locale === "en" ? "en-US" : "th-TH", {
    timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short",
  });
  const due = request.expectedResolutionAt;
  const dueInput = due ? new Date(due.getTime() + 7 * 3600000).toISOString().slice(0,16) : "";
  const overdue = due && request.status === "IN_PROGRESS" && due < new Date();
  const errorMessage = typeof error === "string" ? ERRORS[error] : null;
  return (
    <div className="app-page">
      <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-bold text-app-text-sub"><Icon name="arrow_back" size={15} />{t("แจ้งปัญหาทั้งหมด", "All issues")}</Link>
      <section className="mx-auto mt-4 max-w-3xl rounded-3xl border border-app-border bg-app-surface p-5 lg:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 break-words text-2xl font-extrabold text-app-text worky-illustrated-title"><PageHeadingArt scene="requests" />{request.title}</h1>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_CLS[request.status]}`}>{t(...STATUS_LABEL[request.status])}</span>
        </div>
        <dl className="mt-5 grid gap-4 rounded-2xl bg-app-surface-2 p-4 sm:grid-cols-2">
          <div><dt className="text-xs text-app-text-sub">{t("ผู้แจ้ง", "Reported by")}</dt><dd className="mt-1 text-sm font-bold text-app-text">{displayName(request.raisedBy)}</dd></div>
          <div><dt className="text-xs text-app-text-sub">{t("ฝ่ายที่รับเรื่อง", "Receiving department")}</dt><dd className="mt-1 text-sm font-bold text-app-text">{request.targetDepartment?.name ?? "—"}</dd></div>
          <div><dt className="text-xs text-app-text-sub">{t("วันที่แจ้ง", "Reported at")}</dt><dd className="mt-1 text-sm text-app-text">{formatDate(request.createdAt)}</dd></div>
          {request.targetProject && <div><dt className="text-xs text-app-text-sub">{t("โปรเจกต์", "Project")}</dt><dd className="mt-1 text-sm text-app-text">{request.targetProject.name}</dd></div>}
        </dl>
        {request.description && <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-relaxed text-app-text">{request.description}</p>}
        {errorMessage && <p role="alert" className="mt-4 rounded-xl bg-app-danger-soft p-3 text-sm text-app-danger">{t(...errorMessage)}</p>}
        {saved === "1" && <p role="status" className="mt-4 text-sm font-bold text-app-success">{t("บันทึกการตอบรับแล้ว", "Response saved")}</p>}
        <div className="mt-6 border-t border-app-border pt-5">
          <h2 className="text-base font-extrabold text-app-text">{t("แนวทางแก้ไข", "Resolution plan")}</h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-app-text">{request.responsePlan ?? t("รอฝ่ายที่รับเรื่องตอบกลับ", "Waiting for the receiving department")}</p>
          {due && <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-bold ${overdue ? "bg-app-danger-soft text-app-danger" : "bg-app-accent-soft text-app-accent"}`}>{overdue ? t("เลยกำหนดแก้ไข", "Past expected completion") : t("กำหนดเสร็จ", "Expected completion")} · {formatDate(due)}</p>}
        </div>
        {canAct && <details className="mt-5 rounded-2xl border border-app-border p-4">
          <summary className="cursor-pointer text-sm font-bold text-app-accent">{t("ตอบรับ / อัปเดตเรื่อง", "Respond / update issue")}</summary>
          <IssueResponseForm id={id} version={request.updatedAt.toISOString()} currentStatus={request.status} due={dueInput} />
        </details>}
        {request.updates.length > 0 && <section className="mt-6">
          <h2 className="text-base font-extrabold text-app-text">{t("ประวัติการอัปเดต", "Update history")}</h2>
          <ol className="mt-3 grid gap-3">{request.updates.map(update => <li key={update.id} className="rounded-2xl border border-app-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full px-2 py-1 text-xs font-bold ${STATUS_CLS[update.status]}`}>{t(...STATUS_LABEL[update.status])}</span><span className="text-xs text-app-text-sub">{displayName(update.author)} · {formatDate(update.createdAt)}</span></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-app-text">{update.note}</p>
            {update.expectedResolutionAt && <p className="mt-2 text-xs text-app-text-sub">{t("กำหนดเสร็จ", "Expected completion")} · {formatDate(update.expectedResolutionAt)}</p>}
          </li>)}</ol>
        </section>}
      </section>
    </div>
  );
}
