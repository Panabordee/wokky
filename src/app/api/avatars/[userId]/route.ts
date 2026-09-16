import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { UPLOADS_DIR } from "@/lib/uploads";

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
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await db.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
  if (!user?.avatarUrl) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const bytes = await readFile(path.join(UPLOADS_DIR, user.avatarUrl));
    const ext = user.avatarUrl.toLowerCase().slice(user.avatarUrl.lastIndexOf("."));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing on disk" }, { status: 404 });
  }
}
