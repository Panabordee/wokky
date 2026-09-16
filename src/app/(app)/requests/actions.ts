"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { notifyUsers, memberIdsOfDepartments } from "@/lib/notify";
import { emit } from "@/lib/events";
import type { HelpRequestKind, HelpRequestStatus } from "@prisma/client";

async function requireSession() {
  const session = await auth();
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function createHelpRequest(formData: FormData) {
  const session = await requireSession();
  const kind = String(formData.get("kind") ?? "REQUEST") as HelpRequestKind;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const targetDepartmentId = String(formData.get("targetDepartmentId") ?? "") || null;
  const targetProjectId = String(formData.get("targetProjectId") ?? "") || null;

  if (!title || !targetDepartmentId || !["REQUEST", "ISSUE"].includes(kind)) {
    redirect("/requests/new?error=missing");
  }

  const request = await db.helpRequest.create({
    data: { kind, title, description, raisedByUserId: session.user.id, targetDepartmentId, targetProjectId },
  });

  revalidatePath("/requests");
  emit("task");
  await logActivity("helprequest.create", title, request.id);

  const recipients = await memberIdsOfDepartments([targetDepartmentId as string]);
  await notifyUsers({
    userIds: recipients,
    excludeUserId: session.user.id,
    type: "task",
    title: `${kind === "ISSUE" ? "🚩 แจ้งปัญหา" : "📨 คำขอ"}: ${title}`,
    link: `/requests/${request.id}`,
  });
  redirect(`/requests/${request.id}`);
}

// Target department members, the person who raised it, or an admin can
// move the status forward (or decline it).
export async function updateHelpRequestStatus(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as HelpRequestStatus;
  if (!id || !["OPEN", "IN_PROGRESS", "RESOLVED", "DECLINED"].includes(status)) return;

  const request = await db.helpRequest.findUniqueOrThrow({ where: { id } });
  const isAdmin = ADMIN_ROLES.includes(session.user.orgRole);
  const isRaiser = request.raisedByUserId === session.user.id;
  const isTargetMember = request.targetDepartmentId
    ? await db.userDepartment.findUnique({
        where: { userId_departmentId: { userId: session.user.id, departmentId: request.targetDepartmentId } },
      })
    : null;
  if (!isAdmin && !isRaiser && !isTargetMember) {
    throw new Error("Forbidden: only the target department, the person who raised it, or an admin can update this");
  }

  await db.helpRequest.update({
    where: { id },
    data: {
      status,
      resolvedAt: status === "RESOLVED" || status === "DECLINED" ? new Date() : null,
      resolvedById: status === "RESOLVED" || status === "DECLINED" ? session.user.id : null,
    },
  });
  revalidatePath(`/requests/${id}`);
  revalidatePath("/requests");
  emit("task");
  await logActivity("helprequest.status", `${request.title}: ${status}`, id);

  if (!isRaiser) {
    await notifyUsers({
      userIds: [request.raisedByUserId],
      type: "task",
      title: `อัปเดตคำขอ "${request.title}": ${status}`,
      link: `/requests/${id}`,
    });
  }
}
