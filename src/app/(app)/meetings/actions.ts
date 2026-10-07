"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES } from "@/lib/permissions";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { saveUploadedFile, deleteUploadedFile, isAllowedUploadFilename, MAX_UPLOAD_BYTES } from "@/lib/uploads";
import type { MeetingScope, OrgRole } from "@prisma/client";
import { canCreateMeeting, canViewMeeting } from "@/lib/meeting-perms";
import { notifyUsers, memberIdsOfDepartments } from "@/lib/notify";

async function requireSession() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  return session;
}

const SCOPES: MeetingScope[] = ["ALL", "HEADS", "DEPARTMENT"];

// Same "no scheduling in the past" rule as the กำหนดการ page.
function assertNotInPast(meetingAt: Date | null, errorTarget: string): void {
  if (!meetingAt || meetingAt.getTime() < Date.now() - 30_000) {
    redirect(`/meetings?error=past&next=${encodeURIComponent(errorTarget)}`);
  }
}

export async function createMeeting(formData: FormData) {
  const session = await requireSession();
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };

  const title = String(formData.get("title") ?? "").trim();
  const agenda = String(formData.get("agenda") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const meetingAtRaw = String(formData.get("meetingAt") ?? "");
  const endTimeRaw = String(formData.get("endTime") ?? "");
  const scopeRaw = String(formData.get("scope") ?? "ALL") as MeetingScope;
  const departmentIds = formData.getAll("departmentIds").map(String).filter(Boolean);

  if (!title || !meetingAtRaw) return;
  if (!SCOPES.includes(scopeRaw)) return;
  const scope: MeetingScope = scopeRaw;
  if (!canCreateMeeting(user, scope, scope === "DEPARTMENT" ? departmentIds : [])) {
    throw new Error("Forbidden: cannot schedule this kind of meeting");
  }
  if (!rateLimit(`meeting:${session.user.id}`, 10, 60_000)) {
    redirect("/meetings?error=flood");
  }
  assertNotInPast(new Date(meetingAtRaw), "create");

  const meeting = await db.meeting.create({
    data: {
      title,
      agenda,
      location,
      meetingAt: new Date(meetingAtRaw),
      endTime: endTimeRaw ? new Date(endTimeRaw) : null,
      scope,
      createdById: session.user.id,
      departments:
        scope === "DEPARTMENT"
          ? { create: [...new Set(departmentIds)].map((departmentId) => ({ departmentId })) }
          : undefined,
    },
  });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("meeting.create", `${scope}: ${title}`, meeting.id);
  // Fan-out notifications by scope: ALL → everyone, HEADS → heads+vice
  // heads, DEPARTMENT → members of every selected department.
  let recipientIds: string[] = [];
  if (scope === "ALL") {
    recipientIds = (await db.user.findMany({ where: { deletedAt: null }, select: { id: true } })).map((u) => u.id);
  } else if (scope === "HEADS") {
    const heads = await db.user.findMany({
      where: { orgRole: { in: ["DEPT_HEAD", "DEPT_VICE_HEAD"] }, deletedAt: null },
      select: { id: true },
    });
    recipientIds = heads.map((u) => u.id);
  } else {
    recipientIds = await memberIdsOfDepartments(departmentIds);
  }
  await notifyUsers({
    userIds: recipientIds,
    excludeUserId: session.user.id,
    type: "meeting",
    title: `นัดประชุม: ${title}`,
    body: new Date(meetingAtRaw).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }),
    link: `/meetings?meeting=${meeting.id}`,
  });
  redirect("/meetings");
}

export async function deleteMeeting(formData: FormData) {
  const session = await requireSession();
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const meeting = await db.meeting.findUnique({
    where: { id },
    include: { departments: { select: { departmentId: true } } },
  });
  if (!meeting) return;
  const deptIds = meeting.departments.map((d) => d.departmentId);
  const allowed =
    ADMIN_ROLES.includes(session.user.orgRole) ||
    (meeting.scope === "DEPARTMENT" &&
      (session.user.orgRole === "DEPT_HEAD" || session.user.orgRole === "DEPT_VICE_HEAD") &&
      deptIds.length > 0 &&
      deptIds.every((departmentId) => user.departmentIds.includes(departmentId)));
  if (!allowed) throw new Error("Forbidden: cannot delete this meeting");

  await db.meeting.delete({ where: { id } });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("meeting.delete", meeting.title, id);
}

// Manage permission shared by edit/finish/cancel: same rule as delete.
async function assertCanManageMeeting(meetingId: string, session: { user: { id: string; orgRole: OrgRole; departmentIds: string[]; projectIds: string[] } }) {
  const meeting = await db.meeting.findUnique({
    where: { id: meetingId },
    include: { departments: { select: { departmentId: true } } },
  });
  if (!meeting) return null;
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const deptIds = meeting.departments.map((d) => d.departmentId);
  const allowed =
    ADMIN_ROLES.includes(session.user.orgRole) ||
    meeting.createdById === session.user.id ||
    (meeting.scope === "DEPARTMENT" &&
      (session.user.orgRole === "DEPT_HEAD" || session.user.orgRole === "DEPT_VICE_HEAD") &&
      deptIds.length > 0 &&
      deptIds.every((departmentId) => user.departmentIds.includes(departmentId)));
  if (!allowed) throw new Error("Forbidden: cannot manage this meeting");
  return meeting;
}

// Edit meeting details (title/agenda/location/times) — the start time may
// not be moved into the past when it was already in the future.
export async function editMeeting(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const meeting = await assertCanManageMeeting(id, session);
  if (!meeting) return;

  const title = String(formData.get("title") ?? "").trim();
  const agenda = String(formData.get("agenda") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const meetingAtRaw = String(formData.get("meetingAt") ?? "");
  const endTimeRaw = String(formData.get("endTime") ?? "");
  if (!title || !meetingAtRaw) return;

  const newStart = new Date(meetingAtRaw);
  const startChanged = newStart.getTime() !== meeting.meetingAt.getTime();
  if (startChanged && newStart.getTime() < Date.now() - 30_000) {
    redirect("/meetings?error=past");
  }
  if (meeting.cancelledAt) redirect("/meetings?error=past");

  await db.meeting.update({
    where: { id },
    data: {
      title,
      agenda,
      location,
      meetingAt: newStart,
      endTime: endTimeRaw ? new Date(endTimeRaw) : null,
    },
  });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("meeting.update", title, id);
}

// เสร็จสิ้นประชุม: end the meeting now — it archives into "ประชุมที่ผ่านแล้ว".
export async function finishMeeting(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const meeting = await assertCanManageMeeting(id, session);
  if (!meeting || meeting.cancelledAt) return;

  await db.meeting.update({ where: { id }, data: { endTime: new Date() } });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("meeting.finish", meeting.title, id);
}

// ยกเลิกประชุม: archived with a ยกเลิก badge, excluded from calendar/clock.
export async function cancelMeeting(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const meeting = await assertCanManageMeeting(id, session);
  if (!meeting || meeting.cancelledAt) return;

  await db.meeting.update({
    where: { id },
    data: { cancelledAt: new Date(), endTime: meeting.endTime ?? new Date() },
  });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("meeting.cancel", meeting.title, id);
}

// จดประชุม — minutes/documents attached to a meeting. Anyone who can see
// the meeting can contribute minutes; document types only.
export async function uploadMinutes(formData: FormData) {
  const session = await requireSession();
  const meetingId = String(formData.get("meetingId") ?? "");
  if (!meetingId) return;
  const meeting = await db.meeting.findUnique({
    where: { id: meetingId },
    include: { departments: { select: { departmentId: true } } },
  });
  if (!meeting) return;
  if (
    !canViewMeeting(
      { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds },
      meeting.scope,
      meeting.departments.map((d) => d.departmentId),
    )
  ) {
    throw new Error("Forbidden: not a participant of this meeting");
  }

  const title = String(formData.get("title") ?? "").trim();
  const file = formData.get("file");
  if (!title || !(file instanceof File) || file.size === 0) return;
  if (file.size > MAX_UPLOAD_BYTES) redirect("/meetings?error=filetype");
  if (!isAllowedUploadFilename(file.name)) redirect("/meetings?error=filetype");

  const fileUrl = await saveUploadedFile(meetingId, file);
  await db.meetingMinute.create({
    data: { meetingId, title, fileUrl, uploadedById: session.user.id },
  });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("minutes.upload", `${meeting.title}: ${title}`, meetingId);
}

export async function deleteMinutes(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const minute = await db.meetingMinute.findUnique({ where: { id }, include: { meeting: true } });
  if (!minute) return;
  const allowed =
    ADMIN_ROLES.includes(session.user.orgRole) || minute.uploadedById === session.user.id;
  if (!allowed) throw new Error("Forbidden: cannot delete this minutes file");
  await deleteUploadedFile(minute.fileUrl);
  await db.meetingMinute.delete({ where: { id } });
  revalidatePath("/meetings");
  emit("task");
  await logActivity("minutes.delete", `${minute.meeting.title}: ${minute.title}`, id);
}
