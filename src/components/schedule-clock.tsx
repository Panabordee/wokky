"use client";

import { useEffect, useState } from "react";
import { useT, useLocale } from "./locale-context";
import type { Locale } from "@/lib/locale-shared";

// Live clock + countdown chips for the schedule page. Renders on the
// server with the load-time state (SSR-friendly), then ticks every second
// on the client. All math uses the browser's local clock — the server sets
// TZ=Asia/Bangkok and the audience is Thailand-local, so "now" agrees.
//
// Countdown unit is MINUTES: < 60 min shows "อีก X นาที", >= 60 shows
// "อีก X ชม. [Y นาที]". Events currently running show "กำลังดำเนินอยู่"
// with time-to-end instead.

export type ScheduleEventLite = {
  id: string;
  title: string;
  location: string | null;
  startTime: string; // ISO
  endTime: string | null; // ISO
};

function fmtCountdown(deltaMs: number, locale: Locale): string {
  const mins = Math.max(0, Math.round(deltaMs / 60_000));
  if (locale === "en") {
    if (mins < 60) return `in ${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `in ${h}h${m > 0 ? ` ${m}m` : ""}`;
  }
  if (mins < 60) return `อีก ${mins} นาที`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `อีก ${h} ชม.${m > 0 ? ` ${m} นาที` : ""}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function ScheduleClock({ events }: { events: ScheduleEventLite[] }) {
  const t = useT();
  const locale = useLocale();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    // First tick via timeout (async callback — no cascading render)
    const first = setTimeout(() => setNow(new Date()), 0);
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // Server render / first frame: neutral placeholder, avoids hydration
  // mismatch (server and client seconds won't be identical).
  const display = now ?? null;

  const upcoming = events
    .filter((e) => new Date(e.startTime).getTime() >= (display?.getTime() ?? 0))
    .slice(0, 4);
  const ongoing = events.filter(
    (e) =>
      new Date(e.startTime).getTime() <= (display?.getTime() ?? 0) &&
      (!e.endTime || new Date(e.endTime).getTime() > (display?.getTime() ?? 0)),
  );

  return (
    <div className="rounded-[22px] bg-app-surface p-4">
      <div className="flex items-center justify-center gap-3">
        <p className="text-4xl font-extrabold tabular-nums text-app-text">
          {display ? `${pad(display.getHours())}:${pad(display.getMinutes())}` : "--:--"}
          <span className="ml-1.5 text-lg text-app-text-sub">
            {display ? `:${pad(display.getSeconds())}` : ""}
          </span>
        </p>
      </div>
      {display && (
        <p className="mt-1 text-center text-[11px] font-bold text-app-text-sub">
          {display.toLocaleDateString(locale === "en" ? "en-US" : "th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-1.5">
        {ongoing.map((e) => (
          <div key={e.id} className="flex items-center gap-2 rounded-xl bg-app-success-soft px-3 py-2">
            <span className="h-2 w-2 flex-shrink-0 animate-pulse rounded-full bg-app-success" />
            <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-app-text">
              {e.title}
              {e.location ? ` · ${e.location}` : ""}
            </p>
            <span className="flex-shrink-0 text-[11px] font-bold text-app-success">
              {t("กำลังดำเนินอยู่", "In progress")}
              {e.endTime ? ` · ${fmtCountdown(new Date(e.endTime).getTime() - (display?.getTime() ?? 0), locale)}` : ""}
            </span>
          </div>
        ))}
        {upcoming.map((e) => (
          <div key={e.id} className="flex items-center gap-2 rounded-xl bg-app-surface-2 px-3 py-2">
            <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-app-text">
              {e.title}
              {e.location ? ` · ${e.location}` : ""}
            </p>
            <span className="flex-shrink-0 text-[11px] font-bold text-app-accent">
              {fmtCountdown(new Date(e.startTime).getTime() - (display?.getTime() ?? 0), locale)}
            </span>
          </div>
        ))}
        {ongoing.length === 0 && upcoming.length === 0 && (
          <p className="text-center text-xs text-app-text-sub">{t("ไม่มีรายการถัดไป", "Nothing coming up")}</p>
        )}
      </div>
    </div>
  );
}
