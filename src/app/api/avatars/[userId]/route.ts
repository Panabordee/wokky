import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { UPLOADS_DIR } from "@/lib/uploads";
import { AVATAR_PRESETS } from "@/lib/avatar-presets";

// Serve a user's uploaded avatar — any signed-in team member can view.
// No avatar → 404 (callers fall back to the duck image).
const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/avatars/[userId]">) {
  const { userId } = await ctx.params;
  const session = await auth();
  if (!session || session.user.deleted) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await db.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
  if (!user?.avatarUrl) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.avatarUrl.startsWith("preset:")) {
    const preset = AVATAR_PRESETS.find(item => item.id === user.avatarUrl?.slice(7));
    if (!preset) return NextResponse.json({ error: "Not found" }, { status: 404 });
    try {
      // Return preset bytes directly. Redirecting made the avatar preview/header
      // intermittently resolve to a 0x0 image behind the proxy/CDN.
      const relativePath = preset.src.replace(/^\/+/, "");
      const bytes = await readFile(path.join(process.cwd(), "public", relativePath));
      const ext = path.extname(relativePath).toLowerCase();
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          "Content-Type": MIME[ext] ?? "application/octet-stream",
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return NextResponse.json({ error: "Preset file missing on disk" }, { status: 404 });
    }
  }

  try {
    const bytes = await readFile(path.join(UPLOADS_DIR, user.avatarUrl));
    const ext = user.avatarUrl.toLowerCase().slice(user.avatarUrl.lastIndexOf("."));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing on disk" }, { status: 404 });
  }
}
