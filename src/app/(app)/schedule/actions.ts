"use server";

import { revalidatePath } from "next/cache";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canManageSchedule } from "@/lib/permissions";

async function requireScheduleManager() {
  const session = await auth();
  if (!session || !canManageSchedule({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    throw new Error("Forbidden: only president/vice-president can manage the schedule");
  }
  return session;
}

function parseEventFields(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const startTimeRaw = String(formData.get("startTime") ?? "");
  const endTimeRaw = String(formData.get("endTime") ?? "");
  return {
    title,
    description,
    location,
    startTime: startTimeRaw ? new Date(startTimeRaw) : null,
    endTime: endTimeRaw ? new Date(endTimeRaw) : null,
  };
}

// Requested rule: no scheduling in the past — both create and edit reject
// a start time earlier than now (small 30s slack for submit latency).
function assertNotInPast(startTime: Date | null): void {
  if (!startTime || startTime.getTime() < Date.now() - 30_000) {
    redirect("/schedule?error=past");
  }
}

export async function createScheduleEvent(formData: FormData) {
  const session = await requireScheduleManager();
  const { title, description, location, startTime, endTime } = parseEventFields(formData);
  if (!title || !startTime) return;
  assertNotInPast(startTime);

  await db.scheduleEvent.create({
    data: {
      title,
      description,
      location,
      startTime,
      endTime,
      editedById: session.user.id,
    },
  });
  revalidatePath("/schedule");
  emit("task");
  await logActivity("schedule.create", title);
  redirect("/schedule");
}

// Requested: events are editable (not just create+delete) — but never into
// the past; editing an already-running/finished event's start backwards is
// blocked by the same rule.
export async function editScheduleEvent(formData: FormData) {
  const session = await requireScheduleManager();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const { title, description, location, startTime, endTime } = parseEventFields(formData);
  if (!title || !startTime) return;
  // Only block moving the start INTO the past — editing an event that
  // already started/ended (start unchanged) stays allowed.
  const existing = await db.scheduleEvent.findUnique({ where: { id }, select: { startTime: true } });
  if (!existing) return;
  if (startTime.getTime() !== existing.startTime.getTime()) {
    assertNotInPast(startTime);
  }

  await db.scheduleEvent.update({
    where: { id },
    data: { title, description, location, startTime, endTime, editedById: session.user.id },
  });
  revalidatePath("/schedule");
  emit("task");
  await logActivity("schedule.update", title, id);
}

export async function deleteScheduleEvent(formData: FormData) {
  await requireScheduleManager();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.scheduleEvent.delete({ where: { id } });
  revalidatePath("/schedule");
  emit("task");
  await logActivity("schedule.delete", id);
}
