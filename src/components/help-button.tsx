"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Icon } from "@/components/icon";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useT } from "./locale-context";

type Tab = "web" | "bot";

const WEB_TIPS: [string, string][] = [
  ["เข้าสู่ระบบด้วยบัญชี authentik ของ NaCl", "Sign in with your NaCl authentik account"],
  ["โปรเจกต์: เลือกโปรเจกต์เพื่อดูงานและสมาชิก", "Projects: select a project to view its tasks and members"],
  ["หน้าแรก: สรุปงาน/นัดที่ใกล้ถึง", "Home: summary of tasks/upcoming events"],
  ["งาน: กดเปลี่ยนสถานะได้เลย", "Tasks: tap to change status directly"],
  ["ประชุม/กำหนดการ: ดูนัดที่จะถึง", "Meetings/Schedule: see what's coming up"],
];

const BOT_TIPS: [string, string][] = [
  ["/link code:รหัส — เชื่อมบัญชีด้วยรหัสจากหน้าโปรไฟล์", "/link code:CODE — link your account using the code from your profile"],
  ["/tasks project:ชื่อ — ดูงานของโปรเจกต์", "/tasks project:NAME — view project tasks"],
  ["/meetings — ดูประชุมที่กำลังจะถึง", "/meetings — view upcoming meetings"],
  ["/schedule — ดูปฏิทิน", "/schedule — view your calendar"],
  ["/help — ดูคำสั่งทั้งหมด", "/help — view all commands"],
];

// Plain trigger row — no state of its own. It used to toggle its own
// "open" state internally, but living inside the profile sheet's
// {profileOpen && (...)} block meant clicking it set open=true and (via
// onOpen) closed the sheet in the SAME batched render, which unmounted
// this component before the modal could show. The open/close state now
// lives in the parent (AppShell) instead, via HelpModal below.
export function HelpButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3.5 flex w-full items-center gap-2.5 pt-3.5 text-sm font-bold text-app-text"
    >
      <Image src="/brand/pengu-avatar.png" alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full object-cover" />
      {t("วิธีใช้งาน (เพนกวินสอนใช้)", "How to use (penguin guide)")}
    </button>
  );
}

// Rendered outside the profile sheet's conditional tree so it survives the
// sheet closing when the trigger is tapped.
export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("web");
  // Independent of `open` on purpose — the duck should keep walking across
  // the screen even if the modal gets closed right after feeding it.
  const [feeding, setFeeding] = useState(false);
  useBodyScrollLock(open);
  // Fallback in case onAnimationEnd never fires (e.g. reduced-motion
  // settings skip the animation) — the animation itself is 4s.
  useEffect(() => {
    if (!feeding) return;
    const t = setTimeout(() => setFeeding(false), 4200);
    return () => clearTimeout(t);
  }, [feeding]);

  return (
    <>
      {feeding && (
        <Image
          src="/brand/pengu-avatar.png"
          alt=""
          width={48}
          height={48}
          onAnimationEnd={() => setFeeding(false)}
          className="duck-crossing fixed bottom-6 left-0 z-[70] h-12 w-12 rounded-full object-cover shadow-lg"
        />
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
          <div className="w-full max-w-md rounded-[22px] bg-app-surface p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Image src="/brand/pengu-avatar.png" alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
                <h2 className="text-lg font-extrabold text-app-text">{t("วิธีใช้ Worky", "Worky guide")}</h2>
              </div>
              <button type="button" onClick={onClose} aria-label={t("ปิด", "Close")} className="text-app-text-sub">
                <Icon name="close" size={26} />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setTab("web")}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${
                  tab === "web" ? "bg-app-accent text-app-accent-text" : "bg-app-surface-2 text-app-text-sub"
                }`}
              >
                {t("วิธีใช้เว็บ", "Using the website")}
              </button>
              <button
                type="button"
                onClick={() => setTab("bot")}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${
                  tab === "bot" ? "bg-app-accent text-app-accent-text" : "bg-app-surface-2 text-app-text-sub"
                }`}
              >
                {t("บอท Discord", "Discord bot")}
              </button>
            </div>

            <ul className="mt-4 flex flex-col gap-2.5 text-sm text-app-text">
              {(tab === "web" ? WEB_TIPS : BOT_TIPS).map(([th, en]) => (
                <li key={th} className="flex gap-2">
                  <span className="text-app-accent">•</span>
                  {t(th, en)}
                </li>
              ))}
            </ul>

            <button
              type="button"
              disabled={feeding}
              onClick={() => setFeeding(true)}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-app-accent-soft py-2.5 text-sm font-bold text-app-accent disabled:opacity-50"
            >
              {t("🌾 ให้อาหารเพนกวิน", "🌾 Feed the penguin")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}


const helpVisibilityEvent = "pengu-help-visibility";
function subscribeHelpVisibility(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(helpVisibilityEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(helpVisibilityEvent, listener);
  };
}
function readHelpVisibility() { return localStorage.getItem("pengu-help-hidden") === "1"; }
function serverHelpVisibility(): boolean | null { return null; }
function setHelpVisibility(hidden: boolean) {
  if (hidden) localStorage.setItem("pengu-help-hidden", "1");
  else localStorage.removeItem("pengu-help-hidden");
  window.dispatchEvent(new Event(helpVisibilityEvent));
}

// เพนกวินสอนใช้ แบบลอยขวาล่าง — ซ่อนได้ พอซ่อนจะเหลือแท็บ `<` ยื่นออกมาจาก
// ขอบขวา (จำสถานะซ่อนไว้ใน localStorage ด้วย)
export function FloatingDuckHelp({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  // Hydration starts with the server snapshot before reading browser storage.
  const hidden = useSyncExternalStore(subscribeHelpVisibility, readHelpVisibility, serverHelpVisibility);
  // ลากย้ายตำแหน่งได้ — pos เป็นมุมซ้ายบนของเป็ด (null = ใช้ตำแหน่ง default
  // ขวาล่าง ผ่าน class); ลากแล้วจับกับขอบจอไม่ให้หลุด
  const duckRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ px: number; py: number; sx: number; sy: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duckRef.current) return;
    const rect = duckRef.current.getBoundingClientRect();
    if (pos === null) {
      setPos({ x: rect.left, y: rect.top });
    }
    dragRef.current = { px: e.clientX, py: e.clientY, sx: rect.left, sy: rect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !duckRef.current) return;
    const w = duckRef.current.offsetWidth;
    const h = duckRef.current.offsetHeight;
    const nx = Math.max(0, Math.min(window.innerWidth - w, dragRef.current.sx + (e.clientX - dragRef.current.px)));
    const ny = Math.max(0, Math.min(window.innerHeight - h, dragRef.current.sy + (e.clientY - dragRef.current.py)));
    setPos({ x: nx, y: ny });
  };
  const onPointerUp = () => (dragRef.current = null);

  if (hidden === null) return null;

  if (hidden) {
    return (
      <button
        type="button"
        aria-label={t("เปิดเพนกวินสอนใช้", "Open penguin guide")}
        onClick={() => {
          setHelpVisibility(false);
        }}
        className="fixed right-0 top-1/2 z-30 flex h-14 w-6 items-center justify-center rounded-l-full bg-app-accent text-app-accent-text shadow-md transition-all hover:w-8"
      >
        <Icon name="chevron_left" size={18} />
      </button>
    );
  }

  const posStyle = pos ? { left: pos.x, top: pos.y, right: "auto" as const, bottom: "auto" as const } : undefined;

  return (
    <div
      ref={duckRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className={`fixed z-30 flex cursor-grab flex-col items-center gap-1 touch-none active:cursor-grabbing ${
        pos === null ? "bottom-[88px] right-4 md:bottom-6" : ""
      }`}
      style={posStyle}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("เปิดเพนกวินสอนใช้งาน", "Open penguin guide")}
        className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full shadow-lg ring-2 ring-white/40 transition-transform hover:scale-105"
      >
          <Image src="/brand/pengu-avatar.png" alt={t("เพนกวินสอนใช้", "Penguin guide")} width={56} height={56} className="h-full w-full object-cover" />
          <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-app-accent text-[11px] font-extrabold text-app-accent-text">
            ?
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setHelpVisibility(true);
          }}
          className="rounded-full bg-app-surface/90 px-2 py-0.5 text-[10px] font-bold text-app-text-sub shadow"
        >
          {t("ซ่อน", "Hide")}
        </button>
      </div>
  );
}
