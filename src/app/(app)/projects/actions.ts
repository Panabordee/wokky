"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { projectVisibility } from "@/lib/visibility";
import { canManageProject } from "@/lib/project-permissions";
import { logActivity } from "@/lib/activity";
import { notifyUsers } from "@/lib/notify";
import { emit } from "@/lib/events";

async function requireSession() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  return session;
}

async function loadProjectForPermCheck(projectId: string) {
  return db.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { createdById: true, members: { where: { role: "LEAD" }, select: { userId: true } } },
  });
}

// Any signed-in member can propose a project — they become its LEAD.
export async function createProject(formData: FormData) {
  const session = await requireSession();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const headcountRaw = String(formData.get("desiredHeadcount") ?? "").trim();
  const desiredHeadcount = headcountRaw ? Math.max(1, parseInt(headcountRaw, 10)) : null;
  const departmentIds = formData.getAll("departmentIds").map(String).filter(Boolean);

  if (!name) redirect("/projects/new?error=name");

  const project = await db.project.create({
    data: {
      name,
      description,
      desiredHeadcount,
      createdById: session.user.id,
      members: { create: [{ userId: session.user.id, role: "LEAD" }] },
      requiredDepartments: { create: departmentIds.map((departmentId) => ({ departmentId })) },
    },
  });

  revalidatePath("/projects");
  emit("project");
  await logActivity("project.create", name, project.id);
  redirect(`/projects/${project.id}`);
}

// A member sends a request to join an OPEN project.
export async function requestToJoin(formData: FormData) {
  const session = await requireSession();
  const projectId = String(formData.get("projectId") ?? "");
  const message = String(formData.get("message") ?? "").trim() || null;
  if (!projectId) return;

  const joinable = await db.project.findFirst({ where: { AND: [{ id: projectId, status: "OPEN" }, projectVisibility(session.user)] }, select: { id: true } });
  if (!joinable) throw new Error("Forbidden: project is not open or not visible");

  const alreadyMember = await db.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: session.user.id } },
  });
  if (alreadyMember) return;

  await db.projectJoinRequest.upsert({
    where: { projectId_userId: { projectId, userId: session.user.id } },
    update: { status: "PENDING", message, decidedAt: null, decidedById: null },
    create: { projectId, userId: session.user.id, message },
  });
  revalidatePath(`/projects/${projectId}`);
  emit("project");
  await logActivity("project.join_request", message ?? "", projectId);

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { name: true, createdById: true, members: { where: { role: "LEAD" }, select: { userId: true } } },
  });
  if (project) {
    const leadIds = [project.createdById, ...project.members.map((m) => m.userId)];
    await notifyUsers({
      userIds: leadIds,
      excludeUserId: session.user.id,
      type: "task",
      title: `มีคนขอเข้าร่วมโปรเจกต์: ${project.name}`,
      link: `/projects/${projectId}`,
    });
  }
}

// Project lead (or admin) approves/rejects a pending join request.
export async function decideJoinRequest(formData: FormData) {
  const session = await requireSession();
  const requestId = String(formData.get("requestId") ?? "");
  const decision = String(formData.get("decision") ?? ""); // "approve" | "reject"
  if (!requestId || (decision !== "approve" && decision !== "reject")) return;

  const request = await db.projectJoinRequest.findUniqueOrThrow({ where: { id: requestId } });
  const project = await loadProjectForPermCheck(request.projectId);
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canManageProject(session.user.id, user, { createdById: project.createdById, leadUserIds: project.members.map((m) => m.userId) })) {
    throw new Error("Forbidden: only the project lead or an admin can decide join requests");
  }

  const decided = await db.$transaction(async (tx) => {
    const result = await tx.projectJoinRequest.updateMany({
      where: { id: requestId, status: "PENDING" },
      data: { status: decision === "approve" ? "APPROVED" : "REJECTED", decidedAt: new Date(), decidedById: session.user.id },
    });
    if (!result.count) return false;
    if (decision === "approve") {
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: request.projectId, userId: request.userId } },
        update: {},
        create: { projectId: request.projectId, userId: request.userId, role: "MEMBER" },
      });
    }
    return true;
  });
  if (!decided) return;
  revalidatePath(`/projects/${request.projectId}`);
  emit("project");
  await logActivity("project.join_decide", decision, request.projectId);
  await notifyUsers({
    userIds: [request.userId],
    type: "task",
    title: decision === "approve" ? "คำขอเข้าร่วมโปรเจกต์ได้รับการอนุมัติ" : "คำขอเข้าร่วมโปรเจกต์ถูกปฏิเสธ",
    link: `/projects/${request.projectId}`,
  });
}

// Lead/admin removes a member (can't remove the last LEAD this way — use
// updateProjectStatus/transfer separately if that's ever needed).
export async function removeMember(formData: FormData) {
  const session = await requireSession();
  const projectId = String(formData.get("projectId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  if (!projectId || !userId) return;

  const project = await loadProjectForPermCheck(projectId);
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canManageProject(session.user.id, user, { createdById: project.createdById, leadUserIds: project.members.map((m) => m.userId) })) {
    throw new Error("Forbidden: only the project lead or an admin can remove members");
  }
  if (userId === project.createdById) return; // creator can't be removed this way

  await db.projectMember.deleteMany({ where: { projectId, userId } });
  revalidatePath(`/projects/${projectId}`);
  emit("project");
  await logActivity("project.member_remove", userId, projectId);
}

export async function leaveProject(formData: FormData) {
  const session = await requireSession();
  const projectId = String(formData.get("projectId") ?? "");
  if (!projectId) return;
  const project = await db.project.findUnique({ where: { id: projectId }, select: { createdById: true } });
  if (project?.createdById === session.user.id) return; // creator must transfer/cancel instead
  await db.projectMember.deleteMany({ where: { projectId, userId: session.user.id } });
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  emit("project");
}

// Lead/admin renames a project (and optionally its description).
export async function editProject(formData: FormData) {
  const session = await requireSession();
  const projectId = String(formData.get("projectId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!projectId || !name) return;
  const description = String(formData.get("description") ?? "").trim() || null;

  const project = await loadProjectForPermCheck(projectId);
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canManageProject(session.user.id, user, { createdById: project.createdById, leadUserIds: project.members.map((m) => m.userId) })) {
    throw new Error("Forbidden: only the project lead or an admin can edit this project");
  }
  const before = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } });
  await db.project.update({ where: { id: projectId }, data: { name, description } });
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  emit("project");
  await logActivity("project.rename", `${before.name} → ${name}`, projectId);
}

export async function updateProjectStatus(formData: FormData) {
  const session = await requireSession();
  const projectId = String(formData.get("projectId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!projectId || !["OPEN", "ACTIVE", "COMPLETED", "CANCELLED"].includes(status)) return;

  const project = await loadProjectForPermCheck(projectId);
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canManageProject(session.user.id, user, { createdById: project.createdById, leadUserIds: project.members.map((m) => m.userId) })) {
    throw new Error("Forbidden: only the project lead or an admin can change project status");
  }
  await db.project.update({ where: { id: projectId }, data: { status: status as "OPEN" | "ACTIVE" | "COMPLETED" | "CANCELLED" } });
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  emit("project");
  await logActivity("project.status", status, projectId);
}
