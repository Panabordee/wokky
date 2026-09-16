"use client";

import { useMemo, useState } from "react";
import { useT, useLocale } from "./locale-context";

// Pretty Thai date-time picker, replacing the raw native datetime-local
// everywhere: day / Thai month / Buddhist year (พ.ศ.) / 24-hour clock,
// segmented selects with a live Thai-language preview underneath.
// The hidden input emits the same "YYYY-MM-DDTHH:mm" string the server
// actions already parse (server runs TZ=Asia/Bangkok), so no action changed.

// Abbreviated for the select (full names didn't fit one line on mobile —
// see the live preview line below, which still spells the month out).
const THAI_MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];
const EN_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function parseDefault(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

// Segmented selects styled as ONE flat input field, matching the original
// mockup's input language (surface bg, 1px border, 12px radius, 13px text)
// with the accent-colored preview line like the mockup's time labels.
const selectCls =
  "cursor-pointer appearance-none rounded-lg bg-app-surface px-1.5 py-1.5 text-[12px] font-bold text-app-text outline-none hover:text-app-accent";

export function DateTimeField({
  name,
  label,
  required,
  defaultValue,
  optional,
  compact,
}: {
  name: string;
  label: string;
  required?: boolean;
  // Local "YYYY-MM-DDTHH:mm" string or ISO — pre-fills the field.
  defaultValue?: string | null;
  // Optional fields get an on/off toggle (default: off, i.e. "ไม่ระบุ").
  optional?: boolean;
  // เลือกเล็กลง + แถวเดียวเลื่อนแนวนอน (สำหรับฟอร์มแก้ไขในการ์ดแคบ)
  compact?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const months = locale === "en" ? EN_MONTHS : THAI_MONTHS;
  const initial = useMemo(() => parseDefault(defaultValue), [defaultValue]);
  // An optional field with an existing value (editing something that
  // already has a deadline/end time) must start ON — otherwise it renders
  // "ยังไม่ได้กำหนด" over real data, and submitting without touching the
  // toggle silently wipes that value.
  const [enabled, setEnabled] = useState(!optional || initial !== null);
  const [year, setYear] = useState(initial?.getFullYear() ?? new Date().getFullYear());
  const [month, setMonth] = useState(initial?.getMonth() ?? new Date().getMonth());
  const [day, setDay] = useState(initial?.getDate() ?? new Date().getDate());
  const [hour, setHour] = useState(initial?.getHours() ?? 8);
  const [minute, setMinute] = useState(initial?.getMinutes() ?? 0);

  const daysInMonth = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);
  const clampedDay = Math.min(day, daysInMonth);
  if (clampedDay !== day) setDay(clampedDay);

  const selected = enabled ? new Date(year, month, clampedDay, hour, minute) : null;
  const value = selected
    ? `${year}-${pad(month + 1)}-${pad(clampedDay)}T${pad(hour)}:${pad(minute)}`
    : "";

  const years = [0, 1, 2, 3].map((i) => new Date().getFullYear() + i);
  const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  if (initial && !minutes.includes(minute) && enabled) minutes.push(minute);

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-app-text-sub">
          {label}
          {required ? " *" : ""}
        </span>
        {optional && (
          // Toggle switch (clearer than a pill button) — off = "ยังไม่กำหนด",
          // on = show the picker.
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <span className="relative inline-flex h-5 w-9 items-center">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="peer sr-only"
              />
              <span className="h-5 w-9 rounded-full bg-app-surface-2 transition-colors peer-checked:bg-app-accent" />
              <span className="absolute left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
            </span>
            <span className="text-[11px] font-bold text-app-text-sub">
              {enabled ? t("กำหนดแล้ว", "Set") : t("ยังไม่กำหนด", "Not set")}
            </span>
          </label>
        )}
      </div>

      {enabled ? (
        <div
          className={`mt-1.5 flex items-center gap-0.5 rounded-xl border border-app-border bg-app-surface p-1 ${
            compact ? "flex-nowrap overflow-x-auto" : "flex-wrap"
          }`}
        >
          <select value={clampedDay} onChange={(e) => setDay(Number(e.target.value))} className={selectCls} aria-label={t("วันที่", "Day")}>
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={selectCls} aria-label={t("เดือน", "Month")}>
            {months.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={selectCls} aria-label={locale === "en" ? "Year" : "ปี พ.ศ."}>
            {years.map((y) => (
              <option key={y} value={y}>
                {locale === "en" ? y : y + 543}
              </option>
            ))}
          </select>
          <span className="text-app-text-sub">·</span>
          {/* Grouped so wrapping (on narrow screens / non-compact mode)
              moves "ชั่วโมง:นาที" down as one unit instead of splitting
              the hour, the ":", and the minute across separate lines. */}
          <div className="flex flex-shrink-0 items-center gap-0.5">
            <select value={hour} onChange={(e) => setHour(Number(e.target.value))} className={selectCls} aria-label={t("ชั่วโมง", "Hour")}>
              {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                <option key={h} value={h}>
                  {pad(h)}
                </option>
              ))}
            </select>
            <span className="font-bold text-app-text">:</span>
            <select value={minute} onChange={(e) => setMinute(Number(e.target.value))} className={selectCls} aria-label={t("นาที", "Minute")}>
              {minutes.map((m) => (
                <option key={m} value={m}>
                  {pad(m)}
                </option>
              ))}
            </select>
          </div>
          <p className="flex w-full items-center gap-1.5 px-1 pt-1 text-[12px] font-bold text-app-accent">
            <span className="ic" style={{ fontSize: 15 }}>
              schedule
            </span>
            {selected!.toLocaleString(locale === "en" ? "en-US" : "th-TH", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </p>
        </div>
      ) : (
        <div className="mt-1.5 rounded-xl border border-dashed border-app-border px-3 py-2.5 text-[13px] font-bold text-app-text-sub">
          {t("ยังไม่ได้กำหนด", "Not set")}
        </div>
      )}

      <input type="hidden" name={name} value={value} />
    </div>
  );
}
