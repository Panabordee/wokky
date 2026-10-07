import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { visibleActivity } from "@/lib/visible-activity";
import { displayName } from "@/lib/display-name";
import { LOG_LABEL, IMPORTANT_ACTIONS } from "@/lib/activity-labels";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/empty-state";
import { getT } from "@/lib/i18n";

// Highlights feed — each viewer only sees authorized targets (unlike the admin "ประวัติ"
// tab, which shows the full unfiltered log including routine admin
// housekeeping). Filtered to IMPORTANT_ACTIONS so it reads as "what
// happened" rather than a raw audit dump.
export default async function ActivityPage({ searchParams }: PageProps<"/activity">) {
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t, locale } = await getT();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";

  const candidates = await db.activityLog.findMany({
    where: {
      action: { in: [...IMPORTANT_ACTIONS] },
      ...(query
        ? {
            OR: [
              { detail: { contains: query, mode: "insensitive" } },
              { user: { name: { contains: query, mode: "insensitive" } } },
              { user: { nickname: { contains: query, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const logs = await visibleActivity(session.user, candidates);

  return (
    <div className="app-page">
      <h1 className="text-page-title text-app-text worky-illustrated-title"><PageHeadingArt scene="activity" />{t("ความเคลื่อนไหว", "Activity")}</h1>
      <p className="mt-1 text-xs text-app-text-sub">
        {t("ความเคลื่อนไหวของงาน โปรเจกต์ และฝ่ายที่คุณเข้าถึงได้", "Updates from your tasks, projects and departments")}
      </p>

      <form action="/activity" className="mt-4 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-2.5 lg:max-w-lg">
        <Icon name="search" size={18} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={t("ค้นหา (ชื่อคน / รายละเอียด)...", "Search (name / detail)...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        {query && (
          <Link href="/activity" className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>

      <div className="mt-4 flex flex-col gap-2">
        {logs.map((log) => (
          <div key={log.id} className="elev-1 rounded-2xl bg-app-surface px-3.5 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[13px] font-bold text-app-text">
                {displayName(log.user)}{" "}
                <span className="font-semibold text-app-accent">{t(...(LOG_LABEL[log.action] ?? [log.action, log.action]))}</span>
              </p>
              <p className="flex-shrink-0 text-meta">
                {log.createdAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
            {log.detail && <p className="mt-0.5 truncate text-[12px] text-app-text-sub">{log.detail}</p>}
          </div>
        ))}
        {logs.length === 0 && (
          <EmptyState
            icon="history"
            title={query ? t("ไม่พบความเคลื่อนไหวที่ตรงกับคำค้นหา", "No activity matches your search") : t("ยังไม่มีความเคลื่อนไหว", "Nothing here yet")}
          />
        )}
      </div>
    </div>
  );
}
