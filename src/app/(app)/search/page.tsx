import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canManageUsers, canViewTask } from "@/lib/permissions";
import { canViewMeeting } from "@/lib/meeting-perms";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";

// Global search — ช่องเดียวค้นหางาน/ไฟล์/ประชุม (+ผู้ใช้ เฉพาะแอดมิน)
// Results respect each viewer's permission the same way the source pages
// do, so nothing leaks through search.

function ResultRow({
  href,
  icon,
  title,
  sub,
}: {
  href: string;
  icon: string;
  title: string;
  sub: string;
}) {
  return (
    <Link href={href} className="hover-lift flex items-center gap-2.5 rounded-2xl bg-app-bg px-3.5 py-2.5">
      <Icon name={icon} size={17} className="text-app-text-sub" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-app-text">{title}</p>
        <p className="truncate text-[11px] text-app-text-sub">{sub}</p>
      </div>
    </Link>
  );
}

function Section({
  icon,
  title,
  count,
  children,
}: {
  icon: string;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <section className="rounded-3xl border border-app-border bg-app-surface p-4 shadow-sm">
      <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-app-text">
        <Icon name={icon} size={17} className="text-app-accent" />
        {title} · {count}
      </p>
      <div className="mt-2 flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const session = await auth();
  if (!session) return null;

  const query = typeof q === "string" ? q.trim() : "";
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const { t, locale } = await getT();

  const [tasks, boardItems, meetings, adminUsers] = query
    ? await Promise.all([
        db.task
          .findMany({
            where: {
              OR: [
                { title: { contains: query, mode: "insensitive" } },
                { description: { contains: query, mode: "insensitive" } },
              ],
            },
            include: { project: true },
            orderBy: { createdAt: "desc" },
          })
          .then((rows) =>
            rows
              .filter((t) =>
                canViewTask(user, {
                  projectId: t.projectId,
                  isPublic: t.isPublic,
                }),
              )
              // Cap AFTER filtering — capping the DB query itself could
              // fill the slice with matches the viewer can't see, hiding
              // visible ones further down the result set.
              .slice(0, 15),
          ),
        db.boardItem.findMany({
          where: {
            isPublished: true,
            OR: [
              { title: { contains: query, mode: "insensitive" } },
              { tags: { has: query } },
            ],
          },
          include: { department: true },
          take: 10,
        }),
        db.meeting
          .findMany({
            where: { cancelledAt: null, title: { contains: query, mode: "insensitive" } },
            include: { departments: { select: { departmentId: true } } },
            orderBy: { meetingAt: "desc" },
          })
          .then((rows) =>
            rows
              .filter((m) => canViewMeeting(user, m.scope, m.departments.map((d) => d.departmentId)))
              .slice(0, 10),
          ),
        canManageUsers({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })
          ? db.user.findMany({
              where: {
                deletedAt: null,
                OR: [
                  { name: { contains: query, mode: "insensitive" } },
                  { nickname: { contains: query, mode: "insensitive" } },
                  { email: { contains: query, mode: "insensitive" } },
                  { studentId: { contains: query } },
                ],
              },
              take: 10,
            })
          : Promise.resolve([]),
      ])
    : [[], [], [], []];

  const total = tasks.length + boardItems.length + meetings.length + adminUsers.length;

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="search" />{t("ค้นหา", "Search")}</h1>
      <form action="/search" className="mt-3 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-3 shadow-sm lg:max-w-2xl">
        <Icon name="search" size={19} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          autoFocus
          placeholder={t("ค้นหางาน / ไฟล์ / ประชุม / ผู้ใช้...", "Search tasks / files / meetings / users...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        {query && (
          <Link href="/search" className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>

      {!query && <p className="mt-4 text-sm text-app-text-sub">{t("พิมพ์คำค้นเพื่อค้นหาทั่วทั้งระบบ", "Type a search term to search the whole system")}</p>}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Section icon="checklist" title={t("งาน", "Tasks")} count={tasks.length}>
        {tasks.map((task) => (
          <ResultRow
            key={task.id}
            href={`/tasks/${task.id}`}
            icon="checklist"
            title={task.title}
            sub={task.project ? task.project.name : t("ทุกฝ่าย", "All departments")}
          />
        ))}
        </Section>

        <Section icon="folder_open" title={t("ไฟล์และข้อมูล", "Files & Info")} count={boardItems.length}>
        {boardItems.map((i) => (
          <ResultRow
            key={i.id}
            href={i.departmentId ? `/board/${i.departmentId}` : "/board"}
            icon={i.type === "LINK" ? "link" : "description"}
            title={i.title}
            sub={i.department?.name ?? t("ไฟล์กลาง", "Central files")}
          />
        ))}
        </Section>

        <Section icon="groups" title={t("ประชุม", "Meetings")} count={meetings.length}>
        {meetings.map((m) => (
          <ResultRow
            key={m.id}
            href="/meetings"
            icon="event"
            title={m.title}
            sub={m.meetingAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
          />
        ))}
        </Section>

        {adminUsers.length > 0 && (
          <Section icon="badge" title={t("ผู้ใช้", "Users")} count={adminUsers.length}>
          {adminUsers.map((u) => (
            <ResultRow
              key={u.id}
              href="/admin?tab=users"
              icon="person"
              title={displayName(u)}
              sub={u.studentId ?? u.email}
            />
          ))}
          </Section>
        )}
      </div>

      {query && total === 0 && (
        <p className="mt-6 text-center text-sm text-app-text-sub">
          {t(`ไม่พบผลลัพธ์สำหรับ "${query}"`, `No results for "${query}"`)}
        </p>
      )}
    </div>
  );
}
