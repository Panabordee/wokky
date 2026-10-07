import { auth } from "@/auth";
import { db } from "@/lib/db";
import { taskVisibility } from "@/lib/visibility";
import { privateFile, fileNotFound } from "@/lib/private-file";

export async function GET(req: Request, ctx: RouteContext<"/api/comment-files/[commentId]">) {
  const session = await auth();
  if (!session || session.user.deleted) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { commentId } = await ctx.params;
  const comment = await db.taskComment.findFirst({ where: { id: commentId, task: taskVisibility(session.user) } });
  if (!comment) return fileNotFound();
  return privateFile(comment.fileUrl, new URL(req.url).searchParams.get("download") === "1");
}
