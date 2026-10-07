import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { issueVisibility } from "@/lib/visibility";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/empty-state";
import { getT } from "@/lib/i18n";

const STATUS_LABEL: Record<string, [string, string]> = {
  OPEN: ["รอรับเรื่อง", "Awaiting response"],
  IN_PROGRESS: ["รับเรื่องแล้ว", "In progress"],
  RESOLVED: ["แก้แล้ว", "Resolved"],
  DECLINED: ["ไม่รับเรื่อง", "Declined"],
};
const STATUS_CLS: Record<string, string> = {
  OPEN: "bg-app-warning-soft text-app-warning",
  IN_PROGRESS: "bg-app-accent-soft text-app-accent",
  RESOLVED: "bg-app-success-soft text-app-success",
  DECLINED: "bg-app-surface-2 text-app-text-sub",
};

export default async function RequestsPage({ searchParams }: PageProps<"/requests">) {
  const session = await auth();
  if (!session) return null;
  const { t, locale } = await getT();
  const { status: statusFilterRaw } = await searchParams;
  const statusFilter = typeof statusFilterRaw === "string" && Object.hasOwn(STATUS_LABEL, statusFilterRaw) ? statusFilterRaw : null;

  const requests = await db.helpRequest.findMany({
    where: { AND: [issueVisibility(session.user), statusFilter ? { status: statusFilter as never } : {}] },
    include: { raisedBy: true, targetDepartment: true, targetProject: true },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  const chipCls = (active: boolean) =>
    `flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold ${
      active ? "border-app-accent bg-app-accent text-app-accent-text" : "border-app-border bg-app-surface text-app-text"
    }`;

  return (
    <div className="app-page">
      <div className="app-page-header">
        <div>
          <h1 className="text-page-title text-app-text worky-illustrated-title"><PageHeadingArt scene="requests" />{t("แจ้งปัญหาในแล็บ", "Lab issues")}</h1>
        </div>
        <Link href="/requests/new" aria-label={t("แจ้งปัญหาใหม่", "Report an issue")} className="inline-flex min-h-10 flex-shrink-0 items-center gap-2 rounded-xl bg-app-accent px-4 text-sm font-bold text-app-accent-text">
          <Icon name="add" size={22} />
          {t("แจ้งปัญหา", "Report issue")}
        </Link>
      </div>

      <div className="mt-3.5 flex gap-2 overflow-x-auto pb-1">
        <Link href="/requests" className={chipCls(!statusFilter || statusFilter === "all")}>
          {t("ทั้งหมด", "All")}
        </Link>
        {Object.entries(STATUS_LABEL).map(([value, label]) => (
          <Link key={value} href={`/requests?status=${value}`} className={chipCls(statusFilter === value)}>
            {t(...label)}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {requests.map((r) => (
          <Link key={r.id} href={`/requests/${r.id}`} className="hover-lift elev-1 flex items-start gap-3 rounded-2xl bg-app-surface px-3.5 py-3">
            <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${r.kind === "ISSUE" ? "bg-app-danger-soft text-app-danger" : "bg-app-accent-soft text-app-accent"}`}>
              <Icon name={r.kind === "ISSUE" ? "flag" : "forward_to_inbox"} size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold text-app-text">{r.title}</p>
              <p className="mt-1 break-words text-xs text-app-text-sub">
                {r.raisedBy.nickname || r.raisedBy.name} → {r.targetDepartment?.name ?? "—"}
                {r.targetProject ? ` · ${r.targetProject.name}` : ""} ·{" "}
                {r.createdAt.toLocaleDateString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium" })}
              </p>
              {r.expectedResolutionAt && <p className="mt-2 text-xs font-bold text-app-accent">{t("กำหนดเสร็จ", "Expected completion")} · {r.expectedResolutionAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" })}</p>}
            </div>
            <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_CLS[r.status]}`}>{t(...STATUS_LABEL[r.status])}</span>
          </Link>
        ))}
        {requests.length === 0 && (
          <EmptyState
            icon="forward_to_inbox"
            title={t("ยังไม่มีเรื่องแจ้ง", "No issues yet")}
            actionHref="/requests/new"
            actionLabel={t("แจ้งปัญหา", "Report issue")}
          />
        )}
      </div>
    </div>
  );
}
