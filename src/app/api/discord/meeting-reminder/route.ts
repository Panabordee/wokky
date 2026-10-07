import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendChannelMessage } from "@/lib/discord";

// "Starting soon" meeting reminder — the Discord counterpart to
// production's daily LINE task digest (see camp-management-full's
// src/app/api/line/reminder/route.ts), but event-driven instead of daily:
// meant to be triggered every ~15 min by checkped-lab-meeting-reminder.timer.
// Public on purpose (posted to the shared announcement channel, not
// ephemeral) — everyone in the meeting should see it, unlike /meetings
// and /schedule which are now private per-user replies.
//
// A task-deadline version of this (backlog: "important tasks") is
// intentionally left for later — meetings only for now.
//
// ?secret=<CRON_SECRET> — same shared-secret pattern as the LINE digest,
// since the timer has no session/cookies.
const REMINDER_WINDOW_MIN = 60;

export async function GET(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get("secret") ?? "";
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const channelId = process.env.DISCORD_ANNOUNCEMENT_CHANNEL_ID;
  if (!channelId) {
    return NextResponse.json({ ok: true, skipped: "DISCORD_ANNOUNCEMENT_CHANNEL_ID not set" });
  }

  const now = new Date();
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_MIN * 60_000);

  const meetings = await db.meeting.findMany({
    where: { scope: "ALL", cancelledAt: null, discordReminderSentAt: null, meetingAt: { gte: now, lte: windowEnd } },
    orderBy: { meetingAt: "asc" },
  });

  let sent = 0;
  for (const meeting of meetings) {
    const minutesLeft = Math.max(1, Math.round((meeting.meetingAt.getTime() - now.getTime()) / 60_000));
    const when = minutesLeft >= 60 ? `อีก ${Math.round(minutesLeft / 60)} ชม.` : `อีก ${minutesLeft} นาที`;
    const text = [
      `⏰🔥 เตือนความจำจ้า กวิ้นๆ! ประชุม "${meeting.title}" ${when} จะเริ่มแล้วนะ`,
      meeting.location ? `📍 ${meeting.location}` : null,
      `🕐 ${meeting.meetingAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const authUrl = process.env.AUTH_URL;
      await sendChannelMessage(
        channelId,
        text,
        authUrl ? { label: "ดูรายละเอียดประชุม", url: `${authUrl}/meetings` } : undefined,
      );
      await db.meeting.update({ where: { id: meeting.id }, data: { discordReminderSentAt: new Date() } });
      sent += 1;
    } catch (err) {
      console.error("[discord] meeting reminder push failed:", err);
    }
  }

  return NextResponse.json({ ok: true, checked: meetings.length, sent });
}
