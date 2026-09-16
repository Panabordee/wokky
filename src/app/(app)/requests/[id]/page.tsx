import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES } from "@/lib/permissions";
import { displayName } from "@/lib/display-name";
import { updateHelpRequestStatus } from "../actions";
import { Icon } from "@/components/icon";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

const STATUS_LABEL: Record<string, [string, string]> = {
  OPEN: ["เปิดอยู่", "Open"],
  IN_PROGRESS: ["กำลังดำเนินการ", "In progress"],
  RESOLVED: ["แก้แล้ว", "Resolved"],
  DECLINED: ["ปฏิเสธ", "Declined"],
};
const STATUS_CLS: Record<string, string> = {
  OPEN: "bg-app-danger-soft text-app-danger",
  IN_PROGRESS: "bg-app-accent-soft text-app-accent",
  RESOLVED: "bg-app-success-soft text-app-success",
  DECLINED: "bg-app-surface-2 text-app-text-sub",
};

export default async function RequestDetailPage({ params }: PageProps<"/requests/[id]">) {
  const { id } = await params;
  const session = await auth();
  if (!session) return null;
  const { t, locale } = await getT();

  const request = await db.helpRequest.findUnique({
    where: { id },
    include: { raisedBy: true, targetDepartment: true, targetProject: true, resolvedBy: true },
  });
  if (!request) notFound();

  const isAdmin = ADMIN_ROLES.includes(session.user.orgRole);
  const isRaiser = request.raisedByUserId === session.user.id;
  const isTargetMember = request.targetDepartmentId ? session.user.departmentIds.includes(request.targetDepartmentId) : false;
  const canAct = isAdmin || isRaiser || isTargetMember;

  return (
    <div className="app-page">
      <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-bold text-app-text-sub">
        <Icon name="arrow_back" size={15} />
        {t("คำขอทั้งหมด", "All requests")}
      </Link>

      <div className="elev-1 mx-auto mt-3 max-w-3xl rounded-[22px] bg-app-surface p-5 lg:p-6">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className={`mb-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${request.kind === "ISSUE" ? "bg-app-danger-soft text-app-danger" : "bg-app-accent-soft text-app-accent"}`}>
              {request.kind === "ISSUE" ? `🚩 ${t("แจ้งปัญหา", "Issue")}` : `📨 ${t("คำขอ", "Request")}`}
            </span>
            <h1 className="text-lg font-extrabold text-app-text lg:text-xl">{request.title}</h1>
          </div>
          <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_CLS[request.status]}`}>{t(...STATUS_LABEL[request.status])}</span>
        </div>

        <p className="mt-3 text-xs text-app-text-sub">
          {t("โดย", "By")} {displayName(request.raisedBy)} → {request.targetDepartment?.name ?? "—"}
          {request.targetProject ? ` · ${request.targetProject.name}` : ""}
          {" · "}
          {request.createdAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium", timeStyle: "short" })}
        </p>

        {request.description && <p className="mt-3 whitespace-pre-wrap text-sm text-app-text">{request.description}</p>}

        {request.resolvedBy && (
          <p className="mt-3 text-xs text-app-text-sub">
            {t(...STATUS_LABEL[request.status])} {t("โดย", "by")} {displayName(request.resolvedBy)}
            {request.resolvedAt ? ` · ${request.resolvedAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium", timeStyle: "short" })}` : ""}
          </p>
        )}

        {canAct && request.status !== "RESOLVED" && request.status !== "DECLINED" && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-app-border pt-4">
            {request.status === "OPEN" && (
              <form action={updateHelpRequestStatus}>
                <input type="hidden" name="id" value={request.id} />
                <input type="hidden" name="status" value="IN_PROGRESS" />
                <SubmitButton pendingText="..." className="rounded-xl bg-app-accent-soft px-3.5 py-2 text-xs font-bold text-app-accent">
                  {t("รับเรื่อง (กำลังดำเนินการ)", "Take it on (in progress)")}
                </SubmitButton>
              </form>
            )}
            <form action={updateHelpRequestStatus}>
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="RESOLVED" />
              <SubmitButton pendingText="..." className="rounded-xl bg-app-success-soft px-3.5 py-2 text-xs font-bold text-app-success">
                {t("แก้แล้ว", "Mark resolved")}
              </SubmitButton>
            </form>
            <form action={updateHelpRequestStatus}>
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="DECLINED" />
              <SubmitButton pendingText="..." className="rounded-xl bg-app-surface-2 px-3.5 py-2 text-xs font-bold text-app-text-sub">
                {t("ปฏิเสธ", "Decline")}
              </SubmitButton>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
