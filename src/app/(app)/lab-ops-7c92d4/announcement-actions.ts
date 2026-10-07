"use server";

import { revalidatePath } from "next/cache";
import { emit } from "@/lib/events";
import { logActivity } from "@/lib/activity";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canAnnounce } from "@/lib/permissions";
import { notifyUsers } from "@/lib/notify";
import { sendChannelMessage } from "@/lib/discord";

export async function postAnnouncement(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted || !canAnnounce({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    throw new Error("Forbidden: only president/vice-president can post announcements");
  }
  const text = String(formData.get("text") ?? "").trim();
  if (!text) return;
  const expiresAtRaw = String(formData.get("expiresAt") ?? "");
  const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;

  await db.announcement.create({ data: { text, createdById: session.user.id, expiresAt } });
  revalidatePath("/lab-ops-7c92d4");
  revalidatePath("/");
  emit("announcements");
  await logActivity("announcement.create", text.slice(0, 80));
  // Fan-out in-app announcement to everyone.
  const everyone = await db.user.findMany({ where: { deletedAt: null }, select: { id: true } });
  await notifyUsers({
    userIds: everyone.map((u) => u.id),
    excludeUserId: session.user.id,
    type: "announcement",
    title: `ประกาศ: ${text.slice(0, 60)}`,
    link: "/",
  });
  // Discord: push to the shared announcement channel, if configured — a
  // no-op when unset (see src/lib/discord.ts sendChannelMessage).
  const discordChannelId = process.env.DISCORD_ANNOUNCEMENT_CHANNEL_ID;
  if (discordChannelId) {
    try {
      await sendChannelMessage(discordChannelId, `📣 ประกาศ\n${text}\n${process.env.AUTH_URL ?? ""}`);
    } catch (err) {
      console.error("[discord] announcement push failed:", err);
    }
  }
  redirect("/lab-ops-7c92d4?tab=announcements");
}

export async function deleteAnnouncement(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted || !canAnnounce({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    throw new Error("Forbidden: only president/vice-president can delete announcements");
  }
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.announcement.delete({ where: { id } });
  revalidatePath("/lab-ops-7c92d4");
  revalidatePath("/");
  emit("announcements");
  await logActivity("announcement.delete", id);
}

// Edit an announcement: text and optional expiry.
export async function editAnnouncement(formData: FormData) {
  const session = await auth();
  if (!session || session.user.deleted || !canAnnounce({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    throw new Error("Forbidden: only president/vice-president can edit announcements");
  }
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const a = await db.announcement.findUnique({ where: { id } });
  if (!a) return;

  const text = String(formData.get("text") ?? "").trim();
  if (!text) return;
  const expiresAtRaw = String(formData.get("expiresAt") ?? "");
  const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;

  await db.announcement.update({ where: { id }, data: { text, expiresAt } });
  revalidatePath("/lab-ops-7c92d4");
  revalidatePath("/");
  emit("announcements");
  await logActivity("announcement.update", text.slice(0, 80), id);
}
