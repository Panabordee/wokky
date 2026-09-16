import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { displayName } from "@/lib/display-name";
import { canManageProject } from "@/lib/project-permissions";
import { requestToJoin, decideJoinRequest, removeMember, leaveProject, updateProjectStatus } from "../actions";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { SubmitButton } from "@/components/submit-button";

const STATUS_LABEL: Record<string, string> = {
  OPEN: "เปิดรับสมัคร",
  ACTIVE: "กำลังดำเนินการ",
  COMPLETED: "เสร็จสิ้น",
  CANCELLED: "ยกเลิก",
};

export default async function ProjectDetailPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const session = await auth();
  if (!session) return null;

  const project = await db.project.findUnique({
    where: { id },
    include: {
      members: { include: { user: true }, orderBy: { role: "asc" } },
      requiredDepartments: { include: { department: true } },
      joinRequests: { where: { status: "PENDING" }, include: { user: true } },
      tasks: { orderBy: { deadline: "asc" } },
      createdBy: true,
    },
  });
  if (!project) notFound();

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const leadUserIds = project.members.filter((m) => m.role === "LEAD").map((m) => m.userId);
  const manage = canManageProject(session.user.id, user, { createdById: project.createdById, leadUserIds });
  const isMember = project.members.some((m) => m.userId === session.user.id);
  const myPendingRequest = project.joinRequests.find((r) => r.userId === session.user.id);

  return (
    <div className="app-page mx-auto max-w-6xl">
      <section className="rounded-3xl border border-app-border bg-app-surface p-5 shadow-sm lg:p-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-app-text lg:text-2xl">{project.name}</h1>
        <span className="flex-shrink-0 rounded-full bg-app-accent-soft px-2.5 py-1 text-[11px] font-bold text-app-accent">
          {STATUS_LABEL[project.status]}
        </span>
      </div>
      {project.description && <p className="mt-1.5 text-sm text-app-text-sub">{project.description}</p>}

      {project.requiredDepartments.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {project.requiredDepartments.map((rd) => (
            <span key={rd.departmentId} className="rounded-full bg-app-surface-2 px-2.5 py-1 text-[11px] font-bold text-app-text-sub">
              {rd.department.name}
            </span>
          ))}
        </div>
      )}

      {manage && (
        <form action={updateProjectStatus} className="mt-3 flex items-center gap-2">
          <input type="hidden" name="projectId" value={project.id} />
          <select
            name="status"
            defaultValue={project.status}
            className="rounded-xl border border-app-border bg-app-surface px-3 py-2 text-xs font-bold text-app-text outline-none"
          >
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <SubmitButton pendingText="กำลังบันทึก..." className="rounded-xl bg-app-accent-soft px-3 py-2 text-xs font-bold text-app-accent">
            บันทึกสถานะ
          </SubmitButton>
        </form>
      )}
      </section>

      {/* Members */}
      <h2 className="mt-4 text-sm font-extrabold text-app-text">
        สมาชิก ({project.members.length}
        {project.desiredHeadcount ? `/${project.desiredHeadcount}` : ""})
      </h2>
      <div className="mt-2 grid items-start gap-2 md:grid-cols-2 2xl:grid-cols-3">
        {project.members.map((m) => (
          <div key={m.id} className="flex items-center gap-2.5 rounded-2xl bg-app-surface px-3.5 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-app-text">{displayName(m.user)}</p>
              <p className="text-[11px] text-app-text-sub">{m.role === "LEAD" ? "หัวหน้าโปรเจกต์" : "สมาชิก"}</p>
            </div>
            {manage && m.role !== "LEAD" && (
              <form action={removeMember}>
                <input type="hidden" name="projectId" value={project.id} />
                <input type="hidden" name="userId" value={m.userId} />
                <ConfirmSubmit ariaLabel={`ลบ ${displayName(m.user)} ออกจากโปรเจกต์`} title="ลบสมาชิกนี้?" className="text-app-text-sub hover:text-app-danger">
                  <Icon name="close" size={16} />
                </ConfirmSubmit>
              </form>
            )}
          </div>
        ))}
      </div>

      {isMember && !leadUserIds.includes(session.user.id) && project.createdById !== session.user.id && (
        <form action={leaveProject} className="mt-2.5">
          <input type="hidden" name="projectId" value={project.id} />
          <ConfirmSubmit
            tone="danger"
            title="ออกจากโปรเจกต์นี้?"
            className="rounded-xl bg-app-surface-2 px-3.5 py-2 text-xs font-bold text-app-danger"
          >
            ออกจากโปรเจกต์
          </ConfirmSubmit>
        </form>
      )}

      {!isMember && project.status === "OPEN" && !myPendingRequest && (
        <form action={requestToJoin} className="mt-3 flex flex-col gap-2 rounded-2xl bg-app-surface p-3.5">
          <input type="hidden" name="projectId" value={project.id} />
          <textarea
            name="message"
            placeholder="ข้อความถึงหัวหน้าโปรเจกต์ (ไม่บังคับ)"
            rows={2}
            className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
          />
          <SubmitButton pendingText="กำลังส่ง..." className="self-start rounded-xl bg-app-accent px-4 py-2 text-xs font-bold text-app-accent-text">
            ขอเข้าร่วมโปรเจกต์
          </SubmitButton>
        </form>
      )}
      {myPendingRequest && <p className="mt-3 text-xs font-bold text-app-warning">คำขอเข้าร่วมของคุณกำลังรอการอนุมัติ</p>}

      {/* Pending join requests (lead/admin only) */}
      {manage && project.joinRequests.length > 0 && (
        <>
          <h2 className="mt-4 text-sm font-extrabold text-app-text">คำขอเข้าร่วม ({project.joinRequests.length})</h2>
          <div className="mt-2 grid items-start gap-2 md:grid-cols-2">
            {project.joinRequests.map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 rounded-2xl bg-app-surface px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-app-text">{displayName(r.user)}</p>
                  {r.message && <p className="truncate text-[11px] text-app-text-sub">{r.message}</p>}
                </div>
                <form action={decideJoinRequest}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <input type="hidden" name="decision" value="approve" />
                  <SubmitButton pendingText="..." className="rounded-lg bg-app-success-soft px-2.5 py-1.5 text-[11px] font-bold text-app-success">
                    อนุมัติ
                  </SubmitButton>
                </form>
                <form action={decideJoinRequest}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <input type="hidden" name="decision" value="reject" />
                  <SubmitButton pendingText="..." className="rounded-lg bg-app-danger-soft px-2.5 py-1.5 text-[11px] font-bold text-app-danger">
                    ปฏิเสธ
                  </SubmitButton>
                </form>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Tasks in this project */}
      <div className="mt-4 flex items-center justify-between">
        <h2 className="text-sm font-extrabold text-app-text">งานในโปรเจกต์ ({project.tasks.length})</h2>
        {isMember && (
          <Link href={`/tasks/new?projectId=${project.id}`} className="text-xs font-bold text-app-accent">
            + เพิ่มงาน
          </Link>
        )}
      </div>
      <div className="mt-2 grid items-start gap-2 md:grid-cols-2 2xl:grid-cols-3">
        {project.tasks.map((t) => (
          <Link key={t.id} href={`/tasks/${t.id}`} className="hover-lift flex items-center justify-between rounded-2xl bg-app-surface px-3.5 py-2.5">
            <span className="truncate text-sm font-bold text-app-text">{t.title}</span>
            <span className="flex-shrink-0 text-[11px] text-app-text-sub">{t.status}</span>
          </Link>
        ))}
        {project.tasks.length === 0 && <p className="text-sm text-app-text-sub">ยังไม่มีงานในโปรเจกต์นี้</p>}
      </div>
    </div>
  );
}
