import { PageHeadingArt } from "@/components/page-heading-art";
import { avatarSrc } from "@/lib/avatar-src";
import Link from "next/link";
import Image from "next/image";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { projectVisibility } from "@/lib/visibility";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/empty-state";
import { getT } from "@/lib/i18n";

const STATUS_LABEL: Record<string, [string, string]> = {
  OPEN: ["เปิดรับสมัคร", "Open"],
  ACTIVE: ["กำลังดำเนินการ", "Active"],
  COMPLETED: ["เสร็จสิ้น", "Completed"],
  CANCELLED: ["ยกเลิก", "Cancelled"],
};

const STATUS_CLS: Record<string, string> = {
  OPEN: "bg-app-accent-soft text-app-accent",
  ACTIVE: "bg-app-success-soft text-app-success",
  COMPLETED: "bg-app-surface-2 text-app-text-sub",
  CANCELLED: "bg-app-danger-soft text-app-danger",
};

export default async function ProjectsPage() {
  const session = await auth();
  if (!session) return null;
  const { t } = await getT();

  const projects = await db.project.findMany({
    where: projectVisibility(session.user),
    orderBy: { createdAt: "desc" },
    include: {
      members: { include: { user: true } },
      requiredDepartments: { include: { department: true } },
      createdBy: true,
      _count: { select: { tasks: true, joinRequests: { where: { status: "PENDING" } } } },
    },
  });

  return (
    <div className="app-page">
      <div className="app-page-header">
        <div>
          <h1 className="text-page-title text-app-text worky-illustrated-title"><PageHeadingArt scene="projects" />{t("โปรเจกต์", "Projects")}</h1>
          <p className="mt-1 text-xs text-app-text-sub">{projects.length} {t("โปรเจกต์", "projects")}</p>
        </div>
        <Link
          href="/projects/new"
          className="pengu-primary-action inline-flex min-h-10 items-center gap-2 rounded-xl bg-app-accent px-4 text-sm font-bold text-app-accent-text"
        >
          <Icon name="add" size={22} />
          {t("สร้างโปรเจกต์", "Create project")}
        </Link>
      </div>

      <div className="mt-5 grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {projects.map((p) => {
          const lead = p.members.find((m) => m.role === "LEAD") ?? { user: p.createdBy };
          const memberCount = p.members.length;
          const isMember = p.members.some((m) => m.userId === session.user.id);
          return (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className="pengu-project-card hover-lift elev-1 flex min-h-[210px] flex-col gap-3 rounded-3xl bg-app-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 text-base font-extrabold text-app-text">{p.name}</p>
                <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_CLS[p.status]}`}>
                  {t(...STATUS_LABEL[p.status])}
                </span>
              </div>
              {p.description && <p className="line-clamp-2 text-xs text-app-text-sub">{p.description}</p>}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-app-text-sub">
                <span className="flex items-center gap-1">
                  <Icon name="person" size={13} /> {t("หัวหน้า", "Lead")}: {lead.user.nickname || lead.user.name}
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Icon name="groups" size={13} /> {memberCount}
                  {p.desiredHeadcount ? `/${p.desiredHeadcount}` : ""} {t("คน", "members")}
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Icon name="checklist" size={13} /> {p._count.tasks} {t("งาน", "tasks")}
                </span>
                {isMember && <span className="rounded-full bg-app-accent-soft px-2 py-0.5 font-bold text-app-accent">{t("คุณอยู่ในทีมนี้", "Your team")}</span>}
                {p._count.joinRequests > 0 && (
                  <span className="rounded-full bg-app-warning-soft px-2 py-0.5 font-bold text-app-warning">
                    {p._count.joinRequests} {t("คำขอเข้าร่วม", "join requests")}
                  </span>
                )}
              </div>
              {p.requiredDepartments.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.requiredDepartments.map((rd) => (
                    <span key={rd.departmentId} className="rounded-full bg-app-surface-2 px-2 py-0.5 text-[10px] font-bold text-app-text-sub">
                      {rd.department.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-auto flex items-center justify-between border-t border-app-border pt-3">
                <div className="flex -space-x-2">
                  {p.members.slice(0, 4).map((member) => (
                    <Image
                      key={member.userId}
                      src={avatarSrc(member.userId, member.user.avatarUrl)}
                      alt=""
                      width={30}
                      height={30}
                      unoptimized={!!member.user.avatarUrl}
                      className="h-[30px] w-[30px] rounded-full border-2 border-app-surface object-cover"
                    />
                  ))}
                  {memberCount > 4 && (
                    <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-app-surface bg-app-surface-2 text-[9px] font-extrabold text-app-text-sub">
                      +{memberCount - 4}
                    </span>
                  )}
                </div>
                <span className="flex items-center gap-1 text-[11px] font-bold text-app-accent">
                  {t("ดูโปรเจกต์", "View project")} <Icon name="arrow_forward" size={14} />
                </span>
              </div>
            </Link>
          );
        })}
        {projects.length === 0 && (
          <div className="md:col-span-2 2xl:col-span-3">
            <EmptyState
              icon="rocket_launch"
              title={t("ยังไม่มีโปรเจกต์", "No projects yet")}
              actionHref="/projects/new"
              actionLabel={t("เริ่มโปรเจกต์", "Start a project")}
            />
          </div>
        )}
      </div>
    </div>
  );
}
