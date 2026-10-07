import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canAccessDepartmentBoard } from "@/lib/permissions";
import { privateFile, fileNotFound } from "@/lib/private-file";

export async function GET(req: Request, ctx: RouteContext<"/api/board-files/[itemId]">) {
  const session = await auth();
  if (!session || session.user.deleted) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { itemId } = await ctx.params;
  const item = await db.boardItem.findUnique({ where: { id: itemId } });
  if (!item || (item.departmentId && !canAccessDepartmentBoard(session.user, item.departmentId))) return fileNotFound();
  return privateFile(item.fileUrl, new URL(req.url).searchParams.get("download") === "1");
}
