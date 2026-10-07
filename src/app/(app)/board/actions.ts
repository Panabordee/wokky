"use server";

import { revalidatePath } from "next/cache";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES, canAccessDepartmentBoard, canPublishBoardItem } from "@/lib/permissions";
import { saveUploadedFile, deleteUploadedFile, isAllowedUploadFilename, MAX_UPLOAD_BYTES } from "@/lib/uploads";

async function requireSession() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  return session;
}

export async function createBoardItem(formData: FormData) {
  const session = await requireSession();
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };

  const rawDepartmentId = String(formData.get("departmentId") ?? "");
  // "central" = บอร์ดกลาง: any signed-in user may upload; the item is
  // stored with a NULL department and is visible to everyone immediately.
  const isCentral = rawDepartmentId === "central";
  if (!isCentral && !canAccessDepartmentBoard(user, rawDepartmentId)) {
    throw new Error("Forbidden: not a member of this department");
  }

  const title = String(formData.get("title") ?? "").trim();
  const tags = String(formData.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const itemType = String(formData.get("itemType") ?? "");

  if (!title) return;

  if (itemType === "LINK") {
    const externalUrl = String(formData.get("externalUrl") ?? "").trim();
    if (!externalUrl) return;
    await db.boardItem.create({
      data: {
        departmentId: isCentral ? null : rawDepartmentId,
        type: "LINK",
        title,
        tags,
        externalUrl,
        uploadedById: session.user.id,
        isPublished: isCentral,
        publishedAt: isCentral ? new Date() : null,
        publishedById: isCentral ? session.user.id : null,
      },
    });
  } else {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      redirect(isCentral ? "/board?error=filesize" : `/board/${rawDepartmentId}?error=filesize`);
    }
    if (!isAllowedUploadFilename(file.name)) {
      redirect(
        isCentral
          ? "/board?error=filetype"
          : `/board/${rawDepartmentId}?error=filetype`,
      );
    }
    const fileUrl = await saveUploadedFile(isCentral ? "central" : rawDepartmentId, file);
    await db.boardItem.create({
      data: {
        departmentId: isCentral ? null : rawDepartmentId,
        type: "FILE",
        title,
        tags,
        fileUrl,
        uploadedById: session.user.id,
        isPublished: isCentral,
        publishedAt: isCentral ? new Date() : null,
        publishedById: isCentral ? session.user.id : null,
      },
    });
  }
  revalidatePath(isCentral ? "/board" : `/board/${rawDepartmentId}`);
  emit("board");
  await logActivity(
    "board.create",
    `${isCentral ? "บอร์ดกลาง" : "ฝ่าย"}: ${title}`,
  );
  redirect(isCentral ? "/board" : `/board/${rawDepartmentId}`);
}

export async function publishBoardItem(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const item = await db.boardItem.findUniqueOrThrow({ where: { id } });
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!item.departmentId || !canPublishBoardItem(user, { departmentId: item.departmentId })) {
    throw new Error("Forbidden: cannot publish this item");
  }
  await db.boardItem.update({
    where: { id },
    data: { isPublished: true, publishedAt: new Date(), publishedById: session.user.id },
  });
  revalidatePath(`/board/${item.departmentId}`);
  emit("board");
  revalidatePath("/board");
  await logActivity("board.publish", item.title, id);
}

export async function deleteBoardItem(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const item = await db.boardItem.findUniqueOrThrow({ where: { id } });
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  // Central-board items: uploader or president/VP may delete; department
  // items keep the owner-or-publisher rule.
  const isCentral = item.departmentId === null;
  const allowed = isCentral
    ? item.uploadedById === session.user.id ||
      ADMIN_ROLES.includes(session.user.orgRole)
    : item.departmentId !== null &&
      (item.uploadedById === session.user.id ||
        canPublishBoardItem(user, { departmentId: item.departmentId }));
  if (!allowed) {
    throw new Error("Forbidden: cannot delete this item");
  }
  if (item.type === "FILE" && item.fileUrl) {
    await deleteUploadedFile(item.fileUrl);
  }
  await db.boardItem.delete({ where: { id } });
  revalidatePath(isCentral ? "/board" : `/board/${item.departmentId}`);
  emit("board");
  revalidatePath("/board");
  await logActivity("board.delete", item.title, id);
}
