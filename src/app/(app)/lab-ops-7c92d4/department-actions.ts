"use server";

import { revalidatePath } from "next/cache";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canManageDepartments } from "@/lib/permissions";

async function requirePresident() {
  const session = await auth();
  if (!session || session.user.deleted || !canManageDepartments({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    throw new Error("Forbidden: only the president can manage departments");
  }
}

function parseCapacity(formData: FormData, field: string): number | null {
  const raw = String(formData.get(field) ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

export async function createDepartment(formData: FormData) {
  await requirePresident();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const capacityMin = parseCapacity(formData, "capacityMin");
  const capacityMax = parseCapacity(formData, "capacityMax");

  await db.department.create({ data: { name, capacityMin, capacityMax } });
  revalidatePath("/lab-ops-7c92d4");
  emit("departments");
  await logActivity("department.create", name);
  redirect("/lab-ops-7c92d4?tab=departments");
}

export async function renameDepartment(formData: FormData) {
  await requirePresident();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) return;
  await db.department.update({
    where: { id },
    data: { name, capacityMin: parseCapacity(formData, "capacityMin"), capacityMax: parseCapacity(formData, "capacityMax") },
  });
  revalidatePath("/lab-ops-7c92d4");
  emit("departments");
  await logActivity("department.update", name, id);
}

export async function deleteDepartment(formData: FormData) {
  await requirePresident();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const dept = await db.department.findUnique({
    where: { id },
    include: {
      meetings: {
        select: {
          meeting: { include: { departments: { select: { departmentId: true } } } },
        },
      },
    },
  });
  if (!dept) return;

  // Department-scoped meetings owned by this dept only → delete too
  const ownedMeetingIds = dept.meetings
    .filter((m) => m.meeting.scope === "DEPARTMENT" && m.meeting.departments.length === 1)
    .map((m) => m.meeting.id);

  // Board items, project-required-department links, and department
  // memberships all cascade-delete via the schema; only the meetings owned
  // solely by this department need an explicit delete first.
  await db.$transaction([
    db.meeting.deleteMany({ where: { id: { in: ownedMeetingIds } } }),
    db.department.delete({ where: { id } }),
  ]);

  revalidatePath("/lab-ops-7c92d4");
  emit("departments");
  await logActivity("department.delete", dept.name, id);
}
