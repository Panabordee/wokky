"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { saveImageFile, deleteUploadedFile, isAllowedImageFilename, UPLOADS_DIR } from "@/lib/uploads";
import { randomUUID } from "node:crypto";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { logActivity } from "@/lib/activity";
import { emit } from "@/lib/events";
import { AVATAR_PRESETS } from "@/lib/avatar-presets";

export async function changeMyDepartments(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  const ids = [...new Set(formData.getAll("departmentIds").map(String))];
  const departments = await db.department.findMany({ where: { id: { in: ids } } });
  if (!ids.length || departments.length !== ids.length) redirect("/profile?error=department");
  await db.$transaction(async tx => {
    // Serialize concurrent edits of this user's membership, without changing their role.
    await tx.user.update({ where: { id: session.user.id }, data: { updatedAt: new Date() } });
    const primary = await tx.userDepartment.findFirst({ where: { userId: session.user.id, isPrimary: true }, select: { departmentId: true } });
    const primaryId = primary && ids.includes(primary.departmentId) ? primary.departmentId : ids[0];
    await tx.userDepartment.deleteMany({ where: { userId: session.user.id } });
    await tx.userDepartment.createMany({ data: ids.map(departmentId => ({ userId: session.user.id, departmentId, isPrimary: departmentId === primaryId })) });
    await tx.labRosterMember.updateMany({ where: { userId: session.user.id }, data: { departmentNames: departments.map(department => department.name) } });
  });
  revalidatePath("/", "layout");
  emit("users");
  await logActivity("user.department.self", departments.map(department => department.name).join(", "), session.user.id);
  redirect("/profile?departmentsSaved=1");
}

export async function chooseAvatarPreset(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  const preset = String(formData.get("avatarPreset") ?? "");
  if (!AVATAR_PRESETS.some(avatar => avatar.id === preset)) redirect("/profile?error=avatar");
  const previous = await db.user.findUniqueOrThrow({ where: { id: session.user.id }, select: { avatarUrl: true } });
  await db.user.update({ where: { id: session.user.id }, data: { avatarUrl: `preset:${preset}` } });
  if (previous.avatarUrl?.startsWith("avatars/")) await deleteUploadedFile(previous.avatarUrl);
  revalidatePath("/", "layout"); emit("users");
  await logActivity("avatar.update", preset);
  redirect("/profile?avatarSaved=1");
}

// Real name and studentId are locked — derived from the Google account /
// verified email respectively, not user-editable. Nickname is the only
// thing someone can change about their own identity.
export async function updateNickname(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");

  const nickname = String(formData.get("nickname") ?? "").trim();
  await db.user.update({ where: { id: session.user.id }, data: { nickname: nickname || null } });
  revalidatePath("/profile");
  revalidatePath("/");
}


// Upload a custom avatar (images only, ≤5MB). Replaces the previous file
// on disk so uploads don't accumulate.
export async function updateAvatar(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return;
  if (file.size > 5 * 1024 * 1024) redirect("/profile?error=filesize");
  if (!isAllowedImageFilename(file.name)) redirect("/profile?error=filetype");

  const me = await db.user.findUnique({ where: { id: session.user.id }, select: { avatarUrl: true } });
  const fileUrl = await saveImageFile("avatars", file);
  await db.user.update({ where: { id: session.user.id }, data: { avatarUrl: fileUrl } });
  if (me?.avatarUrl) await deleteUploadedFile(me.avatarUrl);
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  await logActivity("avatar.update");
}

// รับรูปที่ครอปแล้วจาก client (canvas data URL 256×256) บันทึกเป็นไฟล์
// avatar — ตรวจ prefix + magic bytes ทุกชั้นกัน upload ผิดประเภท
export async function saveAvatarDataUrl(dataUrl: string) {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");

  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || dataUrl.length > 3_000_000) throw new Error("Invalid avatar data");
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 5 * 1024 * 1024) throw new Error("Avatar too large");
  // magic bytes: JPEG FF D8 FF · PNG 89 50 4E 47 · WebP RIFF....WEBP
  const magic = [buf[0], buf[1], buf[2]];
  const isJpeg = magic[0] === 0xff && magic[1] === 0xd8 && magic[2] === 0xff;
  const isPng = magic[0] === 0x89 && magic[1] === 0x50 && magic[2] === 0x4e;
  const isWebP = buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP";
  if (!isJpeg && !isPng && !isWebP) throw new Error("Invalid image bytes");
  const ext = isJpeg ? "jpg" : isPng ? "png" : "webp";

  const me = await db.user.findUnique({ where: { id: session.user.id }, select: { avatarUrl: true } });
  const name = `${randomUUID()}.${ext}`;
  const dir = path.join(UPLOADS_DIR, "avatars");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  await db.user.update({ where: { id: session.user.id }, data: { avatarUrl: `avatars/${name}` } });
  if (me?.avatarUrl) await deleteUploadedFile(me.avatarUrl);
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  emit("users");
  await logActivity("avatar.update");
}

// Revert to the duck (clears the uploaded avatar).
export async function clearAvatar() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  const me = await db.user.findUnique({ where: { id: session.user.id }, select: { avatarUrl: true } });
  if (me?.avatarUrl) await deleteUploadedFile(me.avatarUrl);
  await db.user.update({ where: { id: session.user.id }, data: { avatarUrl: "preset:cheeky" } });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  emit("users");
  await logActivity("avatar.update", "ใช้รูปเป็ด");
}

// Short-lived code the user pastes into Discord via `/link code:XXXXXX` to
// tie their Discord account to this web account (the bot has no session
// cookie, so this is the only way it can know who's talking to it — see
// src/app/api/discord/interactions/route.ts).
const LINK_CODE_TTL_MS = 10 * 60_000;

function randomLinkCode(): string {
  // 6 chars, unambiguous alphabet (no 0/O/1/I) — typed by hand into Discord.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

export async function generateDiscordLinkCode(): Promise<{ code: string; expiresAt: string }> {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");

  // One live code per user — replace any previous unused one instead of
  // accumulating stale rows.
  await db.discordLinkCode.deleteMany({ where: { userId: session.user.id } });
  const code = randomLinkCode();
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
  await db.discordLinkCode.create({ data: { code, userId: session.user.id, expiresAt } });
  return { code, expiresAt: expiresAt.toISOString() };
}

export async function unlinkDiscord() {
  const session = await auth();
  if (!session || session.user.deleted) throw new Error("Unauthorized");
  await db.discordLink.deleteMany({ where: { userId: session.user.id } });
  revalidatePath("/profile");
}
