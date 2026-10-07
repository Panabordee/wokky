"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { projectVisibility } from "@/lib/visibility";
import { ADMIN_ROLES } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { notifyUsers, memberIdsOfDepartments } from "@/lib/notify";
import { emit } from "@/lib/events";
import type { HelpRequestKind, HelpRequestStatus } from "@prisma/client";
import { parseIssueResponse } from "@/lib/issue-response";

async function requireSession() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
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
  if (!(await db.department.findUnique({ where: { id: targetDepartmentId } })) ||
    (targetProjectId && !(await db.project.findFirst({ where: { AND: [{ id: targetProjectId }, projectVisibility(session.user)] } })))) {
    redirect("/requests/new?error=target");
  }
  if (title.length > 200 || (description?.length ?? 0) > 10000) redirect("/requests/new?error=length");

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

// Only the receiving department or an admin can make a response on its behalf.
export async function updateHelpRequestStatus(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const statusInput = String(formData.get("status") ?? "");
  if (!id) return;

  const request = await db.helpRequest.findUniqueOrThrow({ where: { id } });
  const isAdmin = ADMIN_ROLES.includes(session.user.orgRole);
  const isRaiser = request.raisedByUserId === session.user.id;
  const isTargetMember = request.targetDepartmentId
    ? await db.userDepartment.findUnique({
        where: { userId_departmentId: { userId: session.user.id, departmentId: request.targetDepartmentId } },
      })
    : null;
  if (!isAdmin && !isTargetMember) {
    throw new Error("Forbidden: only the receiving department or an admin can respond");
  }
  const parsed = parseIssueResponse(statusInput, String(formData.get("note") ?? ""), String(formData.get("expectedResolutionAt") ?? ""));
  if ("error" in parsed) redirect(`/requests/${id}?error=${parsed.error}`);
  const { status, note, expectedResolutionAt } = parsed;
  const version = String(formData.get("version") ?? "");
  if (version !== request.updatedAt.toISOString()) redirect(`/requests/${id}?error=conflict`);
  const changed = await db.$transaction(async tx => {
    const result = await tx.helpRequest.updateMany({
      where: { id, updatedAt: request.updatedAt },
      data: {
        status,
        responsePlan: note,
        expectedResolutionAt: status === "OPEN" ? null : expectedResolutionAt ?? request.expectedResolutionAt,
        resolvedAt: status === "RESOLVED" || status === "DECLINED" ? new Date() : null,
        resolvedById: status === "RESOLVED" || status === "DECLINED" ? session.user.id : null,
      },
    });
    if (!result.count) return false;
    await tx.helpRequestUpdate.create({ data: { requestId: id, authorId: session.user.id, status, note, expectedResolutionAt } });
    return true;
  });
  if (!changed) redirect(`/requests/${id}?error=conflict`);
  revalidatePath(`/requests/${id}`);
  revalidatePath("/requests");
  emit("task");
  await logActivity("helprequest.status", `${request.title}: ${status}`, id);

  if (!isRaiser) {
    await notifyUsers({
      userIds: [request.raisedByUserId],
      type: "task",
      title: `อัปเดตเรื่อง "${request.title}": ${{ OPEN: "รอรับเรื่อง", IN_PROGRESS: "รับเรื่องแล้ว", RESOLVED: "แก้ไขแล้ว", DECLINED: "ไม่รับเรื่อง" }[status]}`,
      link: `/requests/${id}`,
    });
  }
  redirect(`/requests/${id}?saved=1`);
}
