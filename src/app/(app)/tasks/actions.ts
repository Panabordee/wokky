"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES, canDeleteTask, canEditTask, canViewAllTasks, canViewTask } from "@/lib/permissions";
import { isProjectLead } from "@/lib/project-permissions";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { notifyUsers, memberIdsOfProject } from "@/lib/notify";
import { ISSUE_TAG } from "@/lib/task-tags";
import type { OrgRole, TaskStatus } from "@prisma/client";

// Anti-spam / flood guards ("กัน ddos"): comments are the cheapest to
// abuse, so they get the tightest limits. Tasks are rate-limited too.
const COMMENT_MAX = 5; // per window
const COMMENT_WINDOW_MS = 60_000;
const DUPLICATE_WINDOW_MS = 10 * 60_000;
const TASK_MAX = 10;
const TASK_WINDOW_MS = 60_000;

async function requireSession() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  return session;
}

function permUser(session: { user: { orgRole: OrgRole; departmentIds: string[]; projectIds: string[] } }) {
  return { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
}

export async function createTask(formData: FormData) {
  const session = await requireSession();
  const user = permUser(session);

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const deadlineRaw = String(formData.get("deadline") ?? "");
  const isPublic = String(formData.get("isPublic") ?? "") === "on";
  // "all" = the ทุกฝ่าย-equivalent pill (admins only): the task gets no
  // project link and becomes org-wide — everyone sees it, only admins edit.
  const projectIdRaw = String(formData.get("projectId") ?? "");
  const isOrgWide = projectIdRaw === "all" && canViewAllTasks(user);
  const projectId = isOrgWide ? null : projectIdRaw || null;

  if (!title) return; // title input is HTML-required anyway
  if (!isOrgWide && !projectId) redirect("/tasks/new?error=project");
  if (!rateLimit(`task.create:${session.user.id}`, TASK_MAX, TASK_WINDOW_MS)) {
    redirect("/tasks/new?error=flood");
  }
  // Must belong to the project (or be an admin) to create a task under it.
  if (projectId && !user.projectIds.includes(projectId) && !canViewAllTasks(user)) {
    redirect("/tasks/new?error=project");
  }

  const task = await db.task.create({
    data: {
      title,
      description,
      deadline: deadlineRaw ? new Date(deadlineRaw) : null,
      isPublic: isOrgWide ? true : isPublic,
      projectId,
    },
  });

  revalidatePath("/tasks");
  emit("task");
  await logActivity("task.create", title, task.id);
  const recipientIds = projectId ? await memberIdsOfProject(projectId) : [];
  await notifyUsers({
    userIds: recipientIds,
    excludeUserId: session.user.id,
    type: "task",
    title: `งานใหม่: ${title}`,
    body: deadlineRaw ? `กำหนดส่ง: ${new Date(deadlineRaw).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}` : undefined,
    link: `/tasks/${task.id}`,
  });
  redirect(`/tasks/${task.id}`);
}

async function requireCanEditTask(taskId: string) {
  const session = await requireSession();
  const task = await db.task.findUniqueOrThrow({ where: { id: taskId } });
  const user = permUser(session);
  if (!canEditTask(user, { projectId: task.projectId, isPublic: task.isPublic })) {
    throw new Error("Forbidden: cannot edit this task");
  }
  return { session, task };
}

export async function updateTaskStatus(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  const status = String(formData.get("status") ?? "") as TaskStatus;
  if (!taskId || !status) return;
  const { task } = await requireCanEditTask(taskId);
  await db.task.update({ where: { id: taskId }, data: { status } });
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  emit("task");
  await logActivity("task.status", `${task.title}: ${status}`, taskId);
}

export async function updateTaskTitle(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  if (!taskId || !title) return;
  const { task } = await requireCanEditTask(taskId);
  await db.task.update({ where: { id: taskId }, data: { title } });
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  emit("task");
  await logActivity("task.title", `${task.title} → ${title}`, taskId);
}

export async function updateTaskDeadline(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  const deadlineRaw = String(formData.get("deadline") ?? "");
  if (!taskId) return;
  const { task } = await requireCanEditTask(taskId);
  await db.task.update({
    where: { id: taskId },
    data: { deadline: deadlineRaw ? new Date(deadlineRaw) : null },
  });
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  emit("task");
  await logActivity("task.deadline", task.title, taskId);
  redirect(`/tasks/${taskId}`);
}

// Open a task to everyone (or close it again) — only project members / admins.
export async function toggleTaskPublic(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  if (!taskId) return;
  const { task } = await requireCanEditTask(taskId);
  await db.task.update({ where: { id: taskId }, data: { isPublic: !task.isPublic } });
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  emit("task");
  await logActivity("task.visibility", `${task.title}: ${!task.isPublic ? "public" : "private"}`, taskId);
}

export async function deleteTask(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  if (!taskId) return;
  const session = await requireSession();
  const task = await db.task.findUniqueOrThrow({ where: { id: taskId } });
  const user = permUser(session);

  let leadOfProject = false;
  if (task.projectId) {
    const project = await db.project.findUnique({
      where: { id: task.projectId },
      select: { createdById: true, members: { where: { role: "LEAD" }, select: { userId: true } } },
    });
    if (project) {
      leadOfProject = isProjectLead(session.user.id, {
        createdById: project.createdById,
        leadUserIds: project.members.map((m) => m.userId),
      });
    }
  }
  if (!canDeleteTask(user, { projectId: task.projectId, isPublic: task.isPublic }, leadOfProject)) {
    throw new Error("Forbidden: only an admin or the project's lead can delete this task");
  }
  await db.task.delete({ where: { id: taskId } });
  revalidatePath("/tasks");
  emit("task");
  await logActivity("task.delete", task.title, taskId);
  redirect("/tasks");
}

export async function addComment(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  const content = String(formData.get("content") ?? "").trim();
  const isIssue = String(formData.get("kind") ?? "") === "issue";
  if (!taskId || !content) return;
  // Anyone who can VIEW the task may comment (view access already implies
  // project membership or an oversight role). The view check is enforced
  // here so a crafted POST can't comment on an invisible task.
  const session = await requireSession();
  const task = await db.task.findUnique({ where: { id: taskId } });
  if (!task) return;
  if (!canViewTask(permUser(session), { projectId: task.projectId, isPublic: task.isPublic })) {
    throw new Error("Forbidden: cannot comment on this task");
  }
  if (!rateLimit(`comment:${session.user.id}`, COMMENT_MAX, COMMENT_WINDOW_MS)) {
    redirect(`/tasks/${taskId}?error=flood`);
  }
  const tag = isIssue ? ISSUE_TAG : "";
  const storedContent = `${tag}${content}`;

  // Duplicate guard: same author posting the exact same text on the same
  // task within the duplicate window is rejected — double-taps and
  // copy-paste spam are the common cases.
  const dup = await db.taskComment.findFirst({
    where: {
      taskId,
      authorId: session.user.id,
      content: storedContent,
      createdAt: { gt: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
    },
    select: { id: true },
  });
  if (dup) redirect(`/tasks/${taskId}?error=duplicate`);

  await db.taskComment.create({
    data: { taskId, authorId: session.user.id, content: storedContent },
  });
  revalidatePath(`/tasks/${taskId}`);
  emit("comment");
  await logActivity(isIssue ? "task.issue" : "comment", content.slice(0, 80), taskId);

  const commentRecipients = task.projectId ? await memberIdsOfProject(task.projectId) : [];
  await notifyUsers({
    userIds: commentRecipients,
    excludeUserId: session.user.id,
    type: "comment",
    title: `${isIssue ? "แจ้งปัญหา" : "ความเห็นใหม่"}: ${content.slice(0, 40)}`,
    link: `/tasks/${taskId}`,
  });
}

// Comment deletion: the author themselves, or president/vice-president.
export async function deleteComment(formData: FormData) {
  const commentId = String(formData.get("commentId") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  if (!commentId || !taskId) return;
  const session = await requireSession();
  const comment = await db.taskComment.findUnique({ where: { id: commentId } });
  if (!comment || comment.taskId !== taskId) return;
  const isAdmin = ADMIN_ROLES.includes(session.user.orgRole);
  if (comment.authorId !== session.user.id && !isAdmin) {
    throw new Error("Forbidden: cannot delete this comment");
  }
  await db.taskComment.delete({ where: { id: commentId } });
  revalidatePath(`/tasks/${taskId}`);
  emit("comment");
  await logActivity("comment.delete", comment.content.slice(0, 80), taskId);
}
