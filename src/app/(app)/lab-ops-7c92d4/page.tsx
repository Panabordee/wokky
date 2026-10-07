import { PageHeadingArt } from "@/components/page-heading-art";
import { avatarSrc } from "@/lib/avatar-src";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { isYearHeadUser } from "@/lib/admin-grants";
import { canAnnounce, canManageDepartments, canManageUsers } from "@/lib/permissions";
import { displayName } from "@/lib/display-name";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { renameDepartment, deleteDepartment } from "./department-actions";
import {
  addUser,
  deleteUser,
  restoreUser,
  hardDeleteUser,
  updateUser,
  removeDepartment,
} from "./user-actions";
import { deleteAnnouncement, editAnnouncement } from "./announcement-actions";
import { DateTimeField } from "@/components/date-time-field";
import { SuccessToast } from "@/components/success-toast";
import { SubmitButton } from "@/components/submit-button";
import { EditSummary } from "@/components/edit-toggle";
import { LOG_LABEL } from "@/lib/activity-labels";
import { getT } from "@/lib/i18n";

function toLocalInputValue(date: Date | null): string {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const ROLE_LABEL: Record<string, [string, string]> = {
  PRESIDENT: ["admin", "Admin"],
  VICE_PRESIDENT: ["admin", "Admin"],
  DEPT_HEAD: ["หัวหน้าฝ่าย", "Department Head"],
  DEPT_VICE_HEAD: ["รองหัวหน้าฝ่าย", "Deputy Department Head"],
  MEMBER: ["สมาชิก", "Member"],
};
const ROLE_OPTIONS = Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }));
const YEAR_LABEL: Record<string, [string, string]> = {
  YEAR_1: ["ปี 1", "Year 1"],
  YEAR_2: ["ปี 2", "Year 2"],
  YEAR_3: ["ปี 3", "Year 3"],
  YEAR_4: ["ปี 4", "Year 4"],
};


function CapacityField({
  name,
  label,
  defaultValue,
  small,
}: {
  name: string;
  label: string;
  defaultValue?: number | string;
  small?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-bold text-app-text-sub">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        name={name}
        defaultValue={defaultValue}
        className={`rounded-xl border border-app-border bg-app-bg text-center text-sm text-app-text outline-none ${
          small ? "h-[34px] w-14" : "h-[38px] w-16"
        }`}
      />
    </label>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-12 items-center justify-center rounded-2xl border px-4 py-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-app-accent ${
        active ? "border-app-accent bg-app-accent text-app-accent-text" : "border-app-border bg-app-surface text-app-text hover:border-app-accent hover:bg-app-accent-soft"
      }`}
    >
      {label}
    </Link>
  );
}

export default async function AdminPage({ searchParams }: PageProps<"/lab-ops-7c92d4">) {
  const { tab, error, q } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route

  const user = { orgRole: session.user.orgRole, departmentIds: [], projectIds: [] };
  if (!canManageUsers(user)) notFound();

  const canManageDept = canManageDepartments(user);
  const allowedTabs = ["dashboard", "users", "announcements", "activity", ...(canManageDept ? ["departments"] : [])];
  const activeTab = typeof tab === "string" && allowedTabs.includes(tab) ? tab : "dashboard";
  const { t } = await getT();

  const newHref =
    activeTab === "departments" ? "/lab-ops-7c92d4/departments/new" : activeTab === "announcements" ? "/lab-ops-7c92d4/announcements/new" : null;

  return (
    <div className="app-page worky-admin-page">
      <div className="app-page-header">
        <h1 className="text-page-title text-app-text worky-illustrated-title"><PageHeadingArt scene="admin" />{t("ผู้ดูแลระบบ", "Admin")}</h1>
        {newHref && (
          <Link
            href={newHref}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-app-accent px-4 text-sm font-bold text-app-accent-text hover:brightness-110 focus-visible:outline-2 focus-visible:outline-app-accent"
          >
            <Icon name="add" size={22} />
            {activeTab === "departments" ? t("เพิ่มฝ่าย", "Add department") : t("เพิ่มประกาศ", "Add announcement")}
          </Link>
        )}
      </div>

      <nav aria-label={t("ส่วนจัดการระบบ", "Administration sections")} className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <Tab href="/lab-ops-7c92d4?tab=dashboard" active={activeTab === "dashboard"} label={t("ภาพรวม", "Overview")} />
        {canManageDept && <Tab href="/lab-ops-7c92d4?tab=departments" active={activeTab === "departments"} label={t("ฝ่ายงาน", "Departments")} />}
        <Tab href="/lab-ops-7c92d4?tab=users" active={activeTab === "users"} label={t("ผู้ใช้งาน", "Users")} />
        <Tab href="/lab-ops-7c92d4?tab=announcements" active={activeTab === "announcements"} label={t("ประกาศ", "Announcements")} />
        <Tab href="/lab-ops-7c92d4?tab=activity" active={activeTab === "activity"} label={t("ประวัติ", "Activity")} />
      </nav>

      {activeTab === "dashboard" && <DashboardTab />}
      {activeTab === "departments" && canManageDept && <DepartmentsTab />}
      {activeTab === "users" && <UsersTab error={typeof error === "string" ? error : null} query={typeof q === "string" ? q : undefined} />}
      {activeTab === "announcements" && <AnnouncementsTab />}
      {activeTab === "activity" && <ActivityLogTab query={typeof q === "string" ? q : undefined} />}
    </div>
  );
}

async function DashboardTab() {
  const { t } = await getT();
  const [projects, tasks] = await Promise.all([
    db.project.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { members: true } } },
    }),
    db.task.findMany({ select: { id: true, status: true, deadline: true, projectId: true } }),
  ]);

  const overall = {
    total: tasks.length,
    done: tasks.filter((t) => t.status === "DONE").length,
    doing: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    todo: tasks.filter((t) => t.status === "TODO").length,
    overdue: tasks.filter(
      // Server component renders per-request — wall-clock is stable here
      // eslint-disable-next-line react-hooks/purity
      (t) => t.status !== "DONE" && t.deadline !== null && t.deadline.getTime() < Date.now(),
    ).length,
  };
  const users = await db.user.count({ where: { deletedAt: null } });

  const perProject = projects.map((project) => {
    const projectTasks = tasks.filter((t) => t.projectId === project.id);
    const done = projectTasks.filter((t) => t.status === "DONE").length;
    const overdue = projectTasks.filter(
      (t) => t.status !== "DONE" && t.deadline !== null && t.deadline.getTime() < Date.now(),
    ).length;
    return { project, members: project._count.members, total: projectTasks.length, done, overdue };
  });

  return (
    <div className="mt-4">
      <div className="mb-5 grid gap-2 sm:grid-cols-3">
        {[
          ["/lab-ops-7c92d4?tab=users", "group", t("จัดการสมาชิก", "Manage members")],
          ["/requests", "support_agent", t("ตรวจปัญหาที่แจ้ง", "Review issues")],
          ["/tasks", "checklist", t("ติดตามงาน", "Track tasks")],
        ].map(([href, icon, label]) => <Link key={href} href={href} className="flex min-h-14 items-center gap-3 rounded-2xl border border-app-border bg-app-surface px-4 py-3 text-sm font-bold text-app-text transition-colors hover:border-app-accent hover:bg-app-accent-soft focus-visible:outline-2 focus-visible:outline-app-accent"><Icon name={icon} size={21} className="text-app-accent" /><span className="flex-1">{label}</span><Icon name="arrow_forward" size={17} className="text-app-text-sub" /></Link>)}
      </div>
      <h2 className="mb-2 text-sm font-bold text-app-text">{t("ภาพรวมแล็บ", "Lab overview")}</h2>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="elev-1 rounded-2xl bg-app-surface p-3.5 text-center">
          <p className="text-[26px] font-extrabold tracking-tight text-app-text">{users}</p>
          <p className="text-meta">{t("ผู้ใช้ทั้งหมด", "Total users")}</p>
        </div>
        <div className="elev-1 rounded-2xl bg-app-surface p-3.5 text-center">
          <p className="text-[26px] font-extrabold tracking-tight text-app-text">{overall.total}</p>
          <p className="mt-0.5 text-meta">{t("งานทั้งหมด", "Total tasks")}</p>
        </div>
        <div className="elev-1 rounded-2xl bg-app-success-soft p-3.5 text-center">
          <p className="text-[26px] font-extrabold tracking-tight text-app-success">{overall.done}</p>
          <p className="mt-0.5 text-[11px] font-bold text-app-success">{t("เสร็จแล้ว", "Done")}</p>
        </div>
        <div className="elev-1 rounded-2xl bg-app-danger-soft p-3.5 text-center">
          <p className="text-[26px] font-extrabold tracking-tight text-app-danger">{overall.overdue}</p>
          <p className="mt-0.5 text-[11px] font-bold text-app-danger">{t("เลยกำหนด", "Overdue")}</p>
        </div>
      </div>

      <details className="mt-4 rounded-2xl border border-app-border bg-app-surface p-3">
        <summary className="cursor-pointer text-sm font-bold text-app-text hover:text-app-accent">{t("ดาวน์โหลดรายงาน", "Download reports")}</summary>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="/api/export?what=tasks" className="rounded-xl bg-app-accent-soft px-4 py-2.5 text-xs font-bold text-app-accent">
          {t("Export สรุปงาน (xlsx)", "Export task summary (xlsx)")}
        </a>
        <a href="/api/export?what=meetings" className="rounded-xl bg-app-accent-soft px-4 py-2.5 text-xs font-bold text-app-accent">
          {t("Export ประชุม + จดประชุม (xlsx)", "Export meetings + minutes (xlsx)")}
        </a>
        <a href="/api/export?what=issues" className="rounded-xl bg-app-accent-soft px-4 py-2.5 text-xs font-bold text-app-accent">
          {t("Export แจ้งปัญหา (xlsx)", "Export reported issues (xlsx)")}
        </a>
      </div>
      </details>

      <p className="text-section-label mb-2 mt-6">{t("ความคืบหน้ารายโปรเจกต์", "Progress by project")}</p>
      {perProject.length === 0 ? (
        <p className="text-xs text-app-text-sub">{t("ยังไม่มีโปรเจกต์", "No projects yet")}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {perProject.map(({ project, members, total, done, overdue }) => {
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            return <Link key={project.id} href={`/projects/${project.id}`} className="rounded-2xl border border-app-border bg-app-surface p-5 transition-colors hover:border-app-accent focus-visible:outline-2 focus-visible:outline-app-accent">
              <div className="flex items-start justify-between gap-3"><h3 className="break-words text-base font-extrabold text-app-text">{project.name}</h3><Icon name="arrow_forward" size={18} className="shrink-0 text-app-accent" /></div>
              <p className="mt-2 text-sm text-app-text-sub">{members} {t("สมาชิก", "members")} · {done}/{total} {t("งานเสร็จแล้ว", "tasks completed")}</p>
              <div className="mt-4 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-app-surface-2"><div className="h-full rounded-full bg-app-accent" style={{ width: `${pct}%` }} /></div><span className="text-sm font-bold text-app-accent">{pct}%</span></div>
              {overdue > 0 && <p className="mt-3 inline-flex rounded-lg bg-app-danger-soft px-2.5 py-1 text-xs font-bold text-app-danger">{t(`เลยกำหนด ${overdue} งาน`, `${overdue} overdue tasks`)}</p>}
            </Link>;
          })}
        </div>
      )}
    </div>
  );
}

async function DepartmentsTab() {
  const { t, locale } = await getT();
  const departments = await db.department.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { members: { where: { user: { deletedAt: null } } } } } },
  });

  return (
    <div className="mt-4">

      <div className="mt-3 grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {departments.map((dept) => (
          <div key={dept.id} className="flex flex-col gap-2.5 rounded-2xl bg-app-surface p-3.5">
            <div className="flex items-center gap-2">
              <form action={renameDepartment} className="flex-1 flex items-center gap-2">
                <input type="hidden" name="id" value={dept.id} />
                <input
                  type="text"
                  name="name"
                  defaultValue={dept.name}
                  className="flex-1 rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text"
                />
              </form>
              <form action={deleteDepartment} className="flex-shrink-0">
                <input type="hidden" name="id" value={dept.id} />
                <ConfirmSubmit
                  className="rounded-xl p-2 text-app-danger hover:bg-app-danger-soft"
                  ariaLabel={t(`ลบฝ่าย ${dept.name}`, `Delete department ${dept.name}`)}
                  title={t(`ลบฝ่าย "${dept.name}"?`, `Delete department "${dept.name}"?`)}
                  message={t(
                    "จะลบไฟล์และประชุมที่เกี่ยวข้องกับฝ่ายนี้ทั้งหมด กู้คืนไม่ได้",
                    "This deletes all files and meetings related to this department. This can't be undone.",
                  )}
                  confirmLabel={t("ยืนยันลบฝ่าย", "Confirm delete")}
                >
                  <Icon name="delete" size={19} />
                </ConfirmSubmit>
              </form>
            </div>
            <form action={renameDepartment} className="flex items-end gap-2">
              <input type="hidden" name="id" value={dept.id} />
              <CapacityField name="capacityMax" label={t("สูงสุด", "Max")} defaultValue={dept.capacityMax ?? ""} small />
              <SubmitButton pendingText={t("กำลังบันทึก...", "Saving...")} className="h-[34px] flex-1 rounded-xl bg-app-accent-soft text-xs font-bold text-app-accent">
                {t("บันทึกจำนวนรับ", "Save capacity")}
              </SubmitButton>
              <SuccessToast text={t("บันทึกฝ่ายแล้ว", "Department saved")} />
            </form>
            <p className="flex flex-wrap items-center gap-1 text-[11px] text-app-text-sub">
              <span>
                {locale === "en"
                  ? `${dept._count.members}${dept.capacityMax !== null ? `/${dept.capacityMax}` : ""} members`
                  : `สมาชิก ${dept._count.members}${dept.capacityMax !== null ? `/${dept.capacityMax}` : ""} คน`}
              </span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

const ADD_USER_ERRORS: Record<string, [string, string]> = {
  email: [
    "อีเมลไม่ถูกต้อง (ต้องอยู่ในโดเมนที่อนุญาต) หรือห้ามใช้ role admin",
    "Invalid email (must be in an allowed domain), or the admin role can't be used here",
  ],
  exists: ["มีบัญชีอีเมลนี้ในระบบอยู่แล้ว", "An account with this email already exists"],
  locked: [
    "admin ถูกล็อกไว้ตามระบบ (PRESIDENT_EMAIL) — ตั้งคนอื่นเป็น admin ไม่ได้",
    "The admin is locked by the system (PRESIDENT_EMAIL) — no one else can be set as admin",
  ],
};

async function UsersTab({ error, query }: { error?: string | null; query?: string }) {
  const actor = await auth();
  const canGrantRoles = actor ? await isYearHeadUser(actor.user.id) : false;
  const { t, locale } = await getT();
  const [allUsers, departments, unlinkedMembers] = await Promise.all([
    db.user.findMany({
      include: { departments: { include: { department: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.department.findMany({ orderBy: { name: "asc" } }),
    db.labRosterMember.findMany({ where: { userId: null }, orderBy: [{ yearLevel: "asc" }, { name: "asc" }] }),
  ]);
  const q = (query ?? "").trim().toLowerCase();
  const deletedUsers = allUsers.filter((u) => u.deletedAt);
  const activeUsers = allUsers.filter((u) => !u.deletedAt);
  const users = q
    ? activeUsers.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.nickname ?? "").toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.studentId ?? "").includes(q) ||
          u.departments.some((d) => d.department.name.toLowerCase().includes(q)),
      )
    : activeUsers;
  const errorMessage = error ? ADD_USER_ERRORS[error] ?? null : null;

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-app-surface px-3.5 py-3">
        <p className="text-sm font-bold text-app-text">{t("สมาชิก NaCl", "NaCl members")}</p>
        <a href="/api/export?what=users" className="rounded-full bg-app-surface-2 px-3.5 py-1.5 text-xs font-bold text-app-text ring-1 ring-app-border">{t("Export รายชื่อ", "Export user list")}</a>
      </div>
      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      {/* Pre-register a user by email: role/dept can be set before the
          person's first Authentik sign-in completes the account. */}
      <details className="mt-4 rounded-2xl border border-app-border bg-app-surface p-4">
        <summary className="cursor-pointer text-sm font-bold text-app-accent">{t("เพิ่มสมาชิก", "Add member")}</summary>
      <form action={addUser} className="mt-3 flex flex-col gap-2 rounded-2xl border border-app-border bg-app-surface px-4 py-3.5 shadow-sm">
        <p className="text-xs font-bold text-app-text-sub">{t("เพิ่มผู้ใช้ด้วยอีเมล (ก่อนเข้าสู่ระบบครั้งแรก)", "Add a user by email (before their first sign-in)")}</p>
        <p className="text-[10px] text-app-text-sub">
          {t(
            "ใช้อีเมลเดียวกับบัญชี Authentik",
            "Use the email from their Authentik account.",
          )}
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1">
            <span className="text-[10px] font-bold text-app-text-sub">{t("อีเมล", "Email")}</span>
            <input
              type="email"
              name="email"
              required
              placeholder="680xxxxx@kmitl.ac.th"
              className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold text-app-text-sub">Role</span>
            <select
              name="orgRole"
              defaultValue="MEMBER"
              className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm font-semibold text-app-text"
            >
              <option value="MEMBER">{t("สมาชิก", "Member")}</option>
              {canGrantRoles && <><option value="DEPT_HEAD">{t("หัวหน้าฝ่าย", "Department Head")}</option>
              <option value="DEPT_VICE_HEAD">{t("รองหัวหน้าฝ่าย", "Deputy Department Head")}</option>
              <option value="VICE_PRESIDENT">{t("admin", "Admin")}</option></>}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold text-app-text-sub">{t("ชั้นปี (เว้นว่าง = เดาจากรหัส)", "Year (blank = infer from student ID)")}</span>
            <select
              name="yearLevel"
              defaultValue=""
              className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm font-semibold text-app-text"
            >
              <option value="">{t("อัตโนมัติ", "Automatic")}</option>
              <option value="YEAR_1">{t("ปี 1", "Year 1")}</option>
              <option value="YEAR_2">{t("ปี 2", "Year 2")}</option>
              <option value="YEAR_3">{t("ปี 3", "Year 3")}</option>
              <option value="YEAR_4">{t("ปี 4", "Year 4")}</option>
            </select>
          </label>
          <SubmitButton pendingText={t("กำลังเพิ่ม...", "Adding...")} className="h-[38px] rounded-xl bg-app-accent px-4 text-xs font-bold text-app-accent-text">
            {t("เพิ่มผู้ใช้", "Add user")}
          </SubmitButton>
        </div>
      </form>
      </details>

      <form action="/lab-ops-7c92d4" className="mt-3 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-2.5 lg:max-w-2xl">
        <Icon name="search" size={18} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={t("ค้นหาผู้ใช้ (ชื่อ / อีเมล / รหัส / ฝ่าย)...", "Search users (name / email / ID / department)...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        <input type="hidden" name="tab" value="users" />
        {q && (
          <Link href="/lab-ops-7c92d4?tab=users" className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>

      <p className="mt-2 px-1 text-[11px] font-bold text-app-text-sub">{t(`ผู้ใช้ ${users.length} คน`, `${users.length} users`)}</p>

      {unlinkedMembers.length > 0 && <details className="mt-4 rounded-2xl border border-app-border bg-app-surface p-4">
        <summary className="cursor-pointer text-sm font-bold text-app-text">{t(`สมาชิกที่ยังไม่เข้าสู่ระบบ (${unlinkedMembers.length})`, `Not signed in yet (${unlinkedMembers.length})`)}</summary>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {unlinkedMembers.filter(member => !q || [member.name, member.thaiName, member.nickname, ...member.departmentNames].some(value => value.toLowerCase().includes(q))).map(member => <div key={member.id} className="rounded-xl bg-app-surface-2 p-3">
            <div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-app-text">{member.thaiName} ({member.nickname})</p><span className="text-xs font-semibold text-app-accent">{member.orgRole === "MEMBER" ? t("สมาชิก", "Member") : "Admin"}</span></div>
            <p className="mt-1 text-xs text-app-text-sub">{member.name}</p>
            <p className="mt-1 text-xs text-app-text-sub">{t(...YEAR_LABEL[member.yearLevel])}{member.isYearHead ? t(" · หัวหน้าชั้นปี", " · Year head") : ""}{member.isLabHead ? t(" · หัวหน้าห้องวิจัย", " · Lab head") : ""}</p>
            <p className="mt-1 text-xs text-app-text-sub">{member.departmentNames.join(" · ") || t("ยังไม่มีฝ่าย", "No department")}</p>
          </div>)}
        </div>
      </details>}

      {deletedUsers.length > 0 && (
        <details className="group mt-2">
          <summary className="flex cursor-pointer select-none list-none items-center justify-between rounded-2xl bg-app-surface-2 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 text-sm font-bold text-app-text-sub">
              <Icon name="person_off" size={18} />
              {t("ผู้ใช้ที่ถูกลบ", "Deleted users")}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-app-text-sub">
              {t(`${deletedUsers.length} คน`, `${deletedUsers.length}`)}
              <Icon name="expand_more" size={18} className="chev" />
            </span>
          </summary>
          <div className="mt-2 flex flex-col gap-2">
            {deletedUsers.map((u) => (
              <div key={u.id} className="flex items-center gap-2.5 rounded-2xl bg-app-surface px-3.5 py-3 opacity-80">
                <div className="h-8 w-8 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 grayscale">
                  <Image src="/brand/pengu-avatar.png" alt="" width={32} height={32} className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-app-text">
                    {displayName(u)}
                  </p>
                  <p className="text-[11px] text-app-text-sub">
                    {t("ลบเมื่อ", "Deleted on")} {u.deletedAt?.toLocaleDateString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium" })}
                  </p>
                </div>
                <form action={restoreUser} className="flex-shrink-0">
                  <input type="hidden" name="userId" value={u.id} />
                  <SubmitButton className="rounded-xl bg-app-success-soft px-3 py-1.5 text-[11px] font-bold text-app-success">
                    {t("กู้คืน", "Restore")}
                  </SubmitButton>
                </form>
                <form action={hardDeleteUser} className="flex-shrink-0">
                  <input type="hidden" name="userId" value={u.id} />
                  <ConfirmSubmit
                    className="rounded-xl p-2.5 text-app-danger hover:bg-app-danger-soft"
                    ariaLabel={t(`ลบถาวร ${displayName(u)}`, `Permanently delete ${displayName(u)}`)}
                    title={t(`ลบถาวร "${displayName(u)}"?`, `Permanently delete "${displayName(u)}"?`)}
                    message={t(
                      `บัญชีนี้ (${u.email}) กับคอมเมนต์ทั้งหมดจะหายไป และกู้คืนไม่ได้ — ถ้ามีผู้ใช้ที่ถูกลบหลายคน เช็คชื่อให้ตรงก่อนกดยืนยัน`,
                      `This account (${u.email}) and all its comments will be gone permanently — if there are several deleted users, double-check the name before confirming.`,
                    )}
                  >
                    <Icon name="delete_forever" size={18} />
                  </ConfirmSubmit>
                </form>
              </div>
            ))}
            {deletedUsers.length === 0 && <p className="text-xs text-app-text-sub">{t("ไม่มี", "None")}</p>}
          </div>
        </details>
      )}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {users.map((u) => {
          const primary = u.departments.find((d) => d.isPrimary);
          const secondary = u.departments.filter((d) => !d.isPrimary);
          return (
            <details key={u.id} className="rounded-2xl border border-app-border bg-app-surface px-4 py-4">
              <summary className="flex cursor-pointer select-none list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
                <div className="h-8 w-8 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2">
                  <Image
                    src={avatarSrc(u.id, u.avatarUrl)}
                    alt=""
                    width={32}
                    height={32}
                    unoptimized={!!u.avatarUrl}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-app-text">{displayName(u)}</p>
                  <p className="mt-0.5 truncate text-[11px] text-app-text-sub">
                    {primary?.department.name ?? t("ไม่มีฝ่าย", "No department")} · {u.yearLevel ? t(...YEAR_LABEL[u.yearLevel]) : "-"} · {u.studentId ?? "-"}
                  </p>
                  {secondary.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-app-text-sub">
                      {t("ฝ่ายที่ 2", "2nd department")}:{" "}
                      {secondary.map((d) => (
                        <form key={d.departmentId} action={removeDepartment} className="inline">
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="departmentId" value={d.departmentId} />
                          <SubmitButton pendingText="..." className="underline">
                            {d.department.name} ✕
                          </SubmitButton>{" "}
                        </form>
                      ))}
                    </p>
                  )}
                </div>
                <Icon name="expand_more" size={18} className="chev text-app-text-sub" />
              </summary>
              <div className="mt-3 flex flex-col gap-2.5 border-t border-app-border pt-3">
                {/* Delete user: president/VP only (enforced server-side).
                    Locks out self-deletion and the locked president row. */}
                <div className="flex justify-end">
                  <form action={deleteUser}>
                    <input type="hidden" name="userId" value={u.id} />
                    <ConfirmSubmit className="rounded-xl p-1.5 text-app-danger hover:bg-app-danger-soft" ariaLabel={t("ลบผู้ใช้", "Delete user")}>
                      <Icon name="delete" size={18} />
                    </ConfirmSubmit>
                  </form>
                </div>
                <form action={updateUser} className="flex flex-col gap-2">
                <input type="hidden" name="userId" value={u.id} />

                {canGrantRoles && <div className="flex items-center gap-2">
                  <span className="w-16 flex-shrink-0 text-[11px] font-bold text-app-text-sub">Role</span>
                  <select
                    name="orgRole"
                    defaultValue=""
                    className="min-w-0 flex-1 rounded-lg border border-app-border bg-app-surface-2 px-2 py-1.5 text-[11px] font-semibold text-app-text"
                  >
                    <option value="">{t(...(ROLE_LABEL[u.orgRole] ?? [u.orgRole, u.orgRole]))} {t("(ไม่เปลี่ยน)", "(no change)")}</option>
                    {ROLE_OPTIONS.filter(r => r.value !== "PRESIDENT").map((r) => (
                      <option key={r.value} value={r.value}>
                        {t(...r.label)}
                      </option>
                    ))}
                  </select>
                </div>}

                {
                  <>
                    <div className="flex items-center gap-2">
                      <span className="w-16 flex-shrink-0 text-[11px] font-bold text-app-text-sub">{t("ฝ่ายหลัก", "Primary dept")}</span>
                      <select
                        name="primaryDepartmentId"
                        defaultValue=""
                        className="min-w-0 flex-1 rounded-lg border border-app-border bg-app-surface-2 px-2 py-1.5 text-[11px] font-semibold text-app-text"
                      >
                        <option value="">
                          {primary ? primary.department.name : t("ไม่มีฝ่าย", "No department")} {t("(ไม่เปลี่ยน)", "(no change)")}
                        </option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="w-16 flex-shrink-0 text-[11px] font-bold text-app-text-sub">{t("ฝ่าย 2", "2nd dept")}</span>
                      <select
                        name="secondDepartmentId"
                        defaultValue=""
                        className="min-w-0 flex-1 rounded-lg border border-app-border bg-app-surface-2 px-2 py-1.5 text-[11px] font-semibold text-app-text"
                      >
                        <option value="" disabled>
                          {t("+เพิ่มฝ่ายที่ 2", "+ Add a 2nd department")}
                        </option>
                        {departments
                          .filter((d) => d.id !== primary?.departmentId)
                          .map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                }

                <SubmitButton
                  pendingText={t("กำลังบันทึก...", "Saving...")}
                  className="mt-0.5 h-9 w-full rounded-xl bg-app-accent text-xs font-bold text-app-accent-text"
                >
                  {t("บันทึก", "Save")}
                </SubmitButton>
                <SuccessToast text={t("บันทึกผู้ใช้แล้ว", "User saved")} />
                </form>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

async function ActivityLogTab({ query }: { query?: string }) {
  const { t, locale } = await getT();
  const q = (query ?? "").trim();
  const logs = await db.activityLog.findMany({
    where: q
      ? {
          OR: [
            { detail: { contains: q, mode: "insensitive" } },
            { action: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { nickname: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : undefined,
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="mt-4">
      <form action="/lab-ops-7c92d4" className="mb-3 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-2.5 lg:max-w-2xl">
        <Icon name="search" size={18} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("ค้นหาประวัติ (ชื่อคน / รายละเอียด / ประเภท)...", "Search activity (name / detail / type)...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        <input type="hidden" name="tab" value="activity" />
        {q && (
          <Link href="/lab-ops-7c92d4?tab=activity" className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>
      <div className="flex flex-col gap-2">
        {logs.map((log) => (
          <div key={log.id} className="rounded-2xl border border-app-border bg-app-surface px-4 py-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[13px] font-bold text-app-text">
                {displayName(log.user)}{" "}
                <span className="font-semibold text-app-accent">{t(...(LOG_LABEL[log.action] ?? [log.action, log.action]))}</span>
              </p>
              <p className="flex-shrink-0 text-[11px] text-app-text-sub">
                {log.createdAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
            {log.detail && <p className="mt-0.5 truncate text-[12px] text-app-text-sub">{log.detail}</p>}
          </div>
        ))}
        {logs.length === 0 && (
          <p className="text-sm text-app-text-sub">{q ? t("ไม่พบประวัติที่ตรงกับคำค้นหา", "No activity matches your search") : t("ยังไม่มีประวัติ", "No activity yet")}</p>
        )}
      </div>
    </div>
  );
}

async function AnnouncementsTab() {
  const { t, locale } = await getT();
  const session = await auth();
  const canPost = session && canAnnounce({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] });
  const announcements = await db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 20 });

  return (
    <div className="mt-4">
      <div className="grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {announcements.map((a) => {
          // eslint-disable-next-line react-hooks/purity
          const expired = a.expiresAt !== null && a.expiresAt.getTime() < Date.now();
          return (
            <div key={a.id} className="rounded-2xl border border-app-border bg-app-surface px-4 py-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-app-text">{a.text}</p>
                  <p className="mt-1 text-[11px] text-app-text-sub">
                    {a.createdAt.toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium", timeStyle: "short" })}
                    {a.expiresAt &&
                      ` · ${t("ถึง", "until")} ${a.expiresAt.toLocaleDateString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "medium" })}${
                        expired ? t(" (หมดอายุแล้ว)", " (expired)") : ""
                      }`}
                  </p>
                  {a.fileUrl && (
                    <a
                      href={`/api/announcement-files/${a.id}`}
                      className="mt-1 inline-flex items-center gap-1 rounded-lg bg-app-surface-2 px-2 py-1 text-[11px] font-bold text-app-accent"
                    >
                      <Icon name="attach_file" size={13} />
                      {t("ไฟล์แนบ", "Attachment")}
                    </a>
                  )}
                </div>
                {canPost && (
                  <form action={deleteAnnouncement}>
                    <input type="hidden" name="id" value={a.id} />
                    <ConfirmSubmit className="flex-shrink-0 text-app-danger">
                      <Icon name="delete" size={18} />
                    </ConfirmSubmit>
                  </form>
                )}
              </div>

              {canPost && (
                <details className="group mt-2">
                  <EditSummary />
                  <form action={editAnnouncement} className="mt-2 flex flex-col gap-2 rounded-xl bg-app-surface-2 p-3">
                    <input type="hidden" name="id" value={a.id} />
                    <textarea
                      name="text"
                      defaultValue={a.text}
                      required
                      rows={3}
                      className="rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none"
                    />
                    <DateTimeField
                      name="expiresAt"
                      label={t("แสดงถึงวันที่", "Show until")}
                      optional
                      defaultValue={toLocalInputValue(a.expiresAt)}
                    />
                    <input
                      type="file"
                      name="file"
                      accept=".pdf,.xls,.xlsx,.doc,.docx"
                      className="rounded-lg border border-app-border bg-app-bg px-2 py-1.5 text-[11px] text-app-text file:mr-2 file:rounded-md file:border-0 file:bg-app-accent-soft file:px-2 file:py-1 file:text-[10px] file:font-bold file:text-app-accent"
                    />
                    <p className="text-[10px] text-app-text-sub">{t("เลือกไฟล์ = เปลี่ยนไฟล์แนบ (ไม่เลือก = คงของเดิม)", "Choose a file to replace the attachment (leave blank to keep the current one)")}</p>
                    <SubmitButton pendingText={t("กำลังบันทึก...", "Saving...")} className="self-start rounded-lg bg-app-accent px-3.5 py-1.5 text-[11px] font-bold text-app-accent-text">
                      {t("บันทึกประกาศ", "Save announcement")}
                    </SubmitButton>
                    <SuccessToast text={t("บันทึกประกาศแล้ว", "Announcement saved")} />
                  </form>
                </details>
              )}
            </div>
          );
        })}
        {announcements.length === 0 && <p className="text-sm text-app-text-sub">{t("ยังไม่มีประกาศ", "No announcements yet")}</p>}
      </div>
    </div>
  );
}
