"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { markAllNotificationsRead } from "@/app/(app)/notification-actions";
import { SubmitButton } from "@/components/submit-button";
import { useT, useLocale } from "./locale-context";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: string;
};

const TYPE_ICON: Record<string, string> = {
  task: "checklist",
  comment: "chat",
  meeting: "groups",
  announcement: "campaign",
};

// 🔔 bell — unread badge + latest items dropdown. Unread count comes
// server-rendered; realtime SSE refreshes keep it live. Clicking an item
// marks everything read (simple MVP semantics).
export function NotificationBell({ items, unread }: { items: NotificationItem[]; unread: number }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t("การแจ้งเตือน", "Notifications")}
        className="relative flex h-9 w-9 items-center justify-center rounded-full bg-app-surface-2 text-app-text"
      >
        <span className="ic" style={{ fontSize: 20 }}>
          notifications
        </span>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-app-danger px-1 text-[9px] font-bold text-app-danger-text">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div id={panelId} role="region" aria-label={t("การแจ้งเตือน", "Notifications")} onKeyDown={event => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } }} className="fixed inset-x-3 top-20 z-30 rounded-2xl bg-app-surface p-3 shadow-xl ring-1 ring-app-border lg:absolute lg:inset-x-auto lg:right-0 lg:top-11 lg:w-[320px]">
            <div className="mb-2.5 flex items-center justify-between border-b border-app-border pb-2.5">
              <p className="text-xs font-extrabold text-app-text">{t("การแจ้งเตือน", "Notifications")}</p>
              {unread > 0 && (
                <form action={markAllNotificationsRead}>
                  <SubmitButton className="text-[11px] font-bold text-app-accent" pendingText="...">
                    {t("ทำเครื่องหมายว่าอ่านแล้ว", "Mark all as read")}
                  </SubmitButton>
                </form>
              )}
            </div>
            <div className="flex max-h-[360px] flex-col gap-1.5 overflow-y-auto">
              {items.map((n) => {
                const inner = (
                  <div
                    className={`flex items-start gap-2.5 rounded-[14px] px-3 py-2.5 ${
                      n.readAt ? "" : "bg-app-accent-soft"
                    }`}
                  >
                    <span className="ic mt-0.5 text-app-text-sub" style={{ fontSize: 16 }}>
                      {TYPE_ICON[n.type] ?? "notifications"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-bold text-app-text">{n.title}</p>
                      {n.body && <p className="truncate text-[11px] text-app-text-sub">{n.body}</p>}
                      <p className="mt-0.5 text-[10px] text-app-text-sub">
                        {new Date(n.createdAt).toLocaleString(locale === "en" ? "en-US" : "th-TH", { dateStyle: "short", timeStyle: "short" })}
                      </p>
                    </div>
                  </div>
                );
                return n.link ? (
                  <Link key={n.id} href={n.link} onClick={() => setOpen(false)}>
                    {inner}
                  </Link>
                ) : (
                  <div key={n.id}>{inner}</div>
                );
              })}
              {items.length === 0 && (
                <p className="py-4 text-center text-xs text-app-text-sub">{t("ยังไม่มีการแจ้งเตือน", "No notifications yet")}</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
