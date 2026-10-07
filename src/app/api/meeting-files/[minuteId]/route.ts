import { auth } from "@/auth";
import { db } from "@/lib/db";
import { meetingVisibility } from "@/lib/visibility";
import { privateFile, fileNotFound } from "@/lib/private-file";

export async function GET(req: Request, ctx: RouteContext<"/api/meeting-files/[minuteId]">) {
  const session = await auth();
  if (!session || session.user.deleted) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { minuteId } = await ctx.params;
  const minute = await db.meetingMinute.findFirst({ where: { id: minuteId, meeting: meetingVisibility(session.user) } });
  if (!minute) return fileNotFound();
  return privateFile(minute.fileUrl, new URL(req.url).searchParams.get("download") === "1");
}
