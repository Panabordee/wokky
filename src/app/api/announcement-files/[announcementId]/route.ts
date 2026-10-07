import { auth } from "@/auth";
import { db } from "@/lib/db";
import { privateFile, fileNotFound } from "@/lib/private-file";

export async function GET(req: Request, ctx: RouteContext<"/api/announcement-files/[announcementId]">) {
  const session = await auth();
  if (!session || session.user.deleted) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { announcementId } = await ctx.params;
  const item = await db.announcement.findUnique({ where: { id: announcementId } });
  if (!item) return fileNotFound();
  return privateFile(item.fileUrl, new URL(req.url).searchParams.get("download") === "1");
}
