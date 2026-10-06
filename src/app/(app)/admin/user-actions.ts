"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { Prisma } from "@prisma/client";
import { auth, deriveYearLevel, isPresidentEmail } from "@/auth";
import { db } from "@/lib/db";
import { canChangeOrgRole, canGrantSecondDepartment, canManageUsers } from "@/lib/permissions";
import { setRegistrationOpen } from "@/lib/registration";
import type { OrgRole, YearLevel } from "@prisma/client";

async function requireUserManager() {
  const session = await auth();
  if (!session || !canManageUsers({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    throw new Error("Forbidden: only president/vice-president can manage users");
  }
  return session;
}

const VALID_ROLES: OrgRole[] = ["PRESIDENT", "VICE_PRESIDENT", "DEPT_HEAD", "DEPT_VICE_HEAD", "MEMBER"];

// One action for the whole per-user card: role + primary department + second
// department in a single form/save. Empty/unchanged fields are skipped so a
// partial edit only touches what the admin actually picked.
export async function updateUser(formData: FormData) {
  const session = await requireUserManager();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return;

  const orgRole = String(formData.get("orgRole") ?? "");
  const primaryDepartmentId = String(formData.get("primaryDepartmentId") ?? "");
  const secondDepartmentId = String(formData.get("secondDepartmentId") ?? "");

  const target = await db.user.findUnique({
    where: { id: userId },
    select: { orgRole: true, email: true },
  });
  if (!target) return;

  // Admin lock: exactly the PRESIDENT_EMAIL account holds PRESIDENT.
  // Anyone else picked as admin is rejected (env self-heal would silently
  // downgrade them anyway — better to fail loudly here).
  const effectiveRole = (orgRole || target.orgRole) as OrgRole;
  if (effectiveRole === "PRESIDENT" && !isPresidentEmail(target.email)) {
    redirect("/admin?tab=users&error=locked");
  }
  // The locked president can't be demoted (the env self-heals anyway —
  // block it here so the panel never lies).
  if (orgRole && orgRole !== "PRESIDENT" && isPresidentEmail(target.email)) {
    redirect("/admin?tab=users&error=locked");
  }

  const ops: Prisma.PrismaPromise<unknown>[] = [];

  if (orgRole) {
    if (!VALID_ROLES.includes(orgRole as OrgRole)) return;
    if (!canChangeOrgRole({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
      throw new Error("Forbidden");
    }
    ops.push(db.user.update({ where: { id: userId }, data: { orgRole: orgRole as OrgRole } }));
  }

  if (effectiveRole === "PRESIDENT") {
    // Policy: the president is ALWAYS a member of ฝ่ายบริหาร (primary).
    // The department is auto-created on first need and replaces every
    // other membership.
    const adminDept = await db.department.upsert({
      where: { name: "ฝ่ายบริหาร" },
      update: {},
      create: { name: "ฝ่ายบริหาร" },
    });
    ops.push(db.userDepartment.deleteMany({ where: { userId } }));
    ops.push(
      db.userDepartment.upsert({
        where: { userId_departmentId: { userId, departmentId: adminDept.id } },
        update: { isPrimary: true },
        create: { userId, departmentId: adminDept.id, isPrimary: true },
      }),
    );
  } else {
    if (primaryDepartmentId) {
      ops.push(
        db.userDepartment.deleteMany({ where: { userId, isPrimary: true } }),
        db.userDepartment.upsert({
          where: { userId_departmentId: { userId, departmentId: primaryDepartmentId } },
          update: { isPrimary: true },
          create: { userId, departmentId: primaryDepartmentId, isPrimary: true },
        }),
      );
    }

    if (secondDepartmentId && secondDepartmentId !== primaryDepartmentId) {
      if (!canGrantSecondDepartment({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
        throw new Error("Forbidden");
      }
      ops.push(
        db.userDepartment.upsert({
          where: { userId_departmentId: { userId, departmentId: secondDepartmentId } },
          update: {},
          create: {
            userId,
            departmentId: secondDepartmentId,
            isPrimary: false,
            addedByUserId: session.user.id,
          },
        }),
      );
    }
  }

  if (ops.length > 0) {
    await db.$transaction(ops);
    revalidatePath("/admin");
    emit("users");
    const changed: string[] = [];
    if (orgRole) changed.push(`role=${orgRole}`);
    if (primaryDepartmentId) changed.push("ฝ่ายหลัก");
    if (secondDepartmentId && secondDepartmentId !== primaryDepartmentId) changed.push("ฝ่าย2");
    await logActivity("user.update", changed.join(", "), userId);
  }
}

export async function toggleRegistration(formData: FormData) {
  await requireUserManager();
  const isOpen = String(formData.get("isOpen") ?? "") === "true";
  await setRegistrationOpen(isOpen);
  revalidatePath("/admin");
  emit("users");
  await logActivity("registration.toggle", isOpen ? "เปิดรับสมัคร" : "ปิดรับสมัคร");
}

export async function removeDepartment(formData: FormData) {
  await requireUserManager();
  const userId = String(formData.get("userId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "");
  if (!userId || !departmentId) return;
  await db.userDepartment.deleteMany({ where: { userId, departmentId } });
  revalidatePath("/admin");
  emit("users");
  await logActivity("user.department.remove", departmentId, userId);
}

// Pre-register an account by email: the row exists before the person ever
// signs in, so the admin can already set role/department for them; on their
// first Google sign-in the row is found by email and completed with their
// real Google profile. googleSub gets a unique placeholder until then.
export async function addUser(formData: FormData) {
  await requireUserManager();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  // Not the org's ALLOWED_EMAIL_REGEX on purpose — this is the mechanism
  // for granting a special-case exception outside that pattern (see
  // auth.ts's signIn callback: an admin-created row bypasses the regex).
  // Just a sanity check on the shape of an email.
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/admin?tab=users&error=email");

  const orgRole = String(formData.get("orgRole") ?? "MEMBER") as OrgRole;
  if (!VALID_ROLES.includes(orgRole) || orgRole === "PRESIDENT") redirect("/admin?tab=users&error=email");

  const yearLevelRaw = String(formData.get("yearLevel") ?? "");
  const yearLevel: YearLevel | null =
    yearLevelRaw === "YEAR_1" || yearLevelRaw === "YEAR_2" || yearLevelRaw === "YEAR_3" || yearLevelRaw === "YEAR_4"
      ? (yearLevelRaw as YearLevel)
      : deriveYearLevel(email.split("@")[0]);

  try {
    await db.user.create({
      data: {
        email,
        googleSub: `pending-${randomUUID()}`,
        name: email.split("@")[0],
        studentId: email.split("@")[0],
        orgRole,
        yearLevel,
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      redirect("/admin?tab=users&error=exists");
    }
    throw err;
  }
  revalidatePath("/admin");
  emit("users");
  await logActivity("user.create", email);
  redirect("/admin?tab=users");
}

export async function deleteUser(formData: FormData) {
  const session = await requireUserManager();
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === session.user.id) return; // cannot delete yourself

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return;
  // The locked president account is the system root — deleting it would
  // break the org's ability to administer anything.
  if (isPresidentEmail(target.email)) return;
  if (target.deletedAt) return; // already soft-deleted

  // SOFT delete: the row stays so past comments/records render as
  // "ผู้ใช้ที่ถูกลบ (รหัส)" — sign-in is blocked by the signIn callback.
  await db.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
  revalidatePath("/admin");
  emit("users");
  await logActivity("user.delete", target.email, userId);
}

// Bring a soft-deleted account back — they can sign in again immediately.
export async function restoreUser(formData: FormData) {
  await requireUserManager();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return;
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target || !target.deletedAt) return;
  await db.user.update({ where: { id: userId }, data: { deletedAt: null } });
  revalidatePath("/admin");
  emit("users");
  await logActivity("user.restore", target.email, userId);
}

// PERMANENT delete: wipes the row and everything owned by it (their task
// comments cascade away; shared resources are handed to the deleting
// admin). For admins cleaning out soft-deleted accounts.
export async function hardDeleteUser(formData: FormData) {
  const session = await requireUserManager();
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === session.user.id) return;

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return;
  if (isPresidentEmail(target.email)) return;

  await db.$transaction([
    db.boardItem.updateMany({ where: { uploadedById: userId }, data: { uploadedById: session.user.id } }),
    // publishedById is a separate FK from uploadedById (a board item can be
    // published by someone other than whoever uploaded it) — missed here
    // before, so deleting a user who'd ever published someone else's item
    // hit the same FK-restrict error as the others below.
    db.boardItem.updateMany({ where: { publishedById: userId }, data: { publishedById: session.user.id } }),
    db.announcement.updateMany({ where: { createdById: userId }, data: { createdById: session.user.id } }),
    db.meeting.updateMany({ where: { createdById: userId }, data: { createdById: session.user.id } }),
    db.scheduleEvent.updateMany({ where: { editedById: userId }, data: { editedById: session.user.id } }),
    // คอมเมนต์ของเขา FK-restrict → ต้องลบก่อน (ลบถาวร = คอมเมนต์หายด้วย)
    db.taskComment.deleteMany({ where: { authorId: userId } }),
    db.user.delete({ where: { id: userId } }),
  ]);
  revalidatePath("/admin");
  emit("users");
  await logActivity("user.hard_delete", target.email, userId);
}
