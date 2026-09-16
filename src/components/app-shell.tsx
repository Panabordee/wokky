"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "./icon";
import { logout } from "@/app/(app)/actions";
import { NotificationBell, type NotificationItem } from "./notification-bell";
import { PageFade } from "./page-fade";
import { HelpModal, FloatingDuckHelp } from "./help-button";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useT } from "./locale-context";
import { LocaleToggle } from "./locale-toggle";

const NAV_ITEMS = [
  { href: "/", icon: "home", th: "หน้าแรก", en: "Home" },
  { href: "/projects", icon: "view_kanban", th: "โปรเจกต์", en: "Projects" },
  { href: "/tasks", icon: "checklist", th: "งาน", en: "Tasks" },
  { href: "/calendar", icon: "calendar_month", th: "ปฏิทิน", en: "Calendar" },
  { href: "/schedule", icon: "schedule", th: "กำหนดการ", en: "Schedule" },
  { href: "/meetings", icon: "groups", th: "ประชุม", en: "Meetings" },
  { href: "/board", icon: "folder_open", th: "ไฟล์", en: "Files" },
];

const ROLE_LABEL: Record<string, [string, string]> = {
  PRESIDENT: ["admin", "Admin"],
  VICE_PRESIDENT: ["admin", "Admin"],
  DEPT_HEAD: ["หัวหน้าฝ่าย", "Department Head"],
  DEPT_VICE_HEAD: ["รองหัวหน้าฝ่าย", "Deputy Department Head"],
  MEMBER: ["สมาชิก", "Member"],
};

export function AppShell({
  userName,
  avatarSrc,
  orgRole,
  canManageUsers,
  notifications,
  unreadCount,
  children,
}: {
  userName: string;
  avatarSrc: string;
  orgRole: string;
  canManageUsers: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  useBodyScrollLock(profileOpen);

  // The layout (and its nav/role props) is cached client-side by the Router
  // Cache for the whole session, so an admin changing this user's role (or
  // department) elsewhere would only show up after a hard reload. Re-fetch
  // the server components whenever the tab regains focus / becomes visible —
  // router.refresh() re-runs layouts and pages but keeps client state.
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const navItems = canManageUsers
    ? [...NAV_ITEMS, { href: "/admin", icon: "shield_person", th: "จัดการระบบ", en: "Admin" }]
    : NAV_ITEMS;

  const activeItem = [...navItems]
    .reverse()
    .find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
  const roleLabel = t(...(ROLE_LABEL[orgRole] ?? [orgRole, orgRole]));

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(0,1fr)]">
      {/* Desktop-first workspace rail. */}
      <aside className="hidden border-r border-app-border bg-app-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-5">
        <Link href="/" className="flex items-center gap-3 px-2" aria-label={t("กลับหน้าแรก", "Back to home")}>
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-app-accent-soft ring-1 ring-app-border">
            <Image src="/duck.jpg" alt="wokky" width={44} height={44} className="duck-waddle h-full w-full object-cover" />
          </div>
          <div>
            <span className="block text-lg font-extrabold tracking-[-0.03em] text-app-text">wokky</span>
            <span className="block text-[11px] font-semibold text-app-text-sub">{t("พื้นที่จัดการค่าย", "Camp workspace")}</span>
          </div>
        </Link>

        <p className="mb-2 mt-9 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-app-text-sub">
          {t("เมนูหลัก", "Workspace")}
        </p>
        <nav className="flex flex-col gap-1" aria-label={t("เมนูหลัก", "Main navigation")}>
          {navItems.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold ${
                  active ? "bg-app-accent text-app-accent-text shadow-sm" : "text-app-text-sub hover:bg-app-surface-2 hover:text-app-text"
                }`}
              >
                <Icon name={item.icon} size={20} />
                {t(item.th, item.en)}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/search"
          className={`nav-link mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold ${
            pathname.startsWith("/search") ? "bg-app-accent text-app-accent-text shadow-sm" : "text-app-text-sub hover:bg-app-surface-2 hover:text-app-text"
          }`}
        >
          <Icon name="search" size={20} />
          {t("ค้นหา", "Search")}
        </Link>

        <div className="mt-auto border-t border-app-border pt-4">
          <button
            onClick={() => setProfileOpen(true)}
            className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:bg-app-surface-2"
            aria-label={t("เปิดโปรไฟล์ของฉัน", "Open my profile")}
          >
            <span className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 ring-1 ring-app-border">
              <Image src={avatarSrc} alt="" width={40} height={40} unoptimized={avatarSrc !== "/duck.jpg"} className="h-full w-full object-cover" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-extrabold text-app-text">{userName}</span>
              <span className="block truncate text-[11px] text-app-text-sub">{roleLabel}</span>
            </span>
            <Icon name="more_horiz" size={19} className="text-app-text-sub" />
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Compact phone/tablet bar. */}
        <header className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-app-border bg-app-bg/90 px-[18px] py-3.5 backdrop-blur-md lg:hidden">
          <Link href="/" className="flex items-center gap-2.5" aria-label={t("กลับหน้าแรก", "Back to home")}>
            <span className="flex h-[34px] w-[34px] items-center justify-center overflow-hidden rounded-xl bg-app-accent-soft">
              <Image src="/duck.jpg" alt="wokky" width={34} height={34} className="duck-waddle h-full w-full object-cover" />
            </span>
            <span className="text-[15px] font-extrabold text-app-text">wokky</span>
          </Link>
          <div className="flex-1" />
          <Link href="/search" aria-label={t("ค้นหา", "Search")} className="flex h-9 w-9 items-center justify-center rounded-full bg-app-surface-2 text-app-text ring-1 ring-app-border">
            <Icon name="search" size={19} />
          </Link>
          <NotificationBell items={notifications} unread={unreadCount} />
          <button onClick={() => setProfileOpen(true)} aria-label={t("โปรไฟล์ของฉัน", "My profile")} className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 ring-1 ring-app-border">
            <Image src={avatarSrc} alt="" width={36} height={36} unoptimized={avatarSrc !== "/duck.jpg"} className="h-full w-full object-cover" />
          </button>
        </header>

        {/* Desktop utility bar keeps global actions visible without crowding pages. */}
        <header className="sticky top-0 z-10 hidden h-20 items-center border-b border-app-border bg-app-bg/90 px-8 backdrop-blur-md lg:flex xl:px-10">
          <div>
            <p className="text-lg font-extrabold tracking-[-0.025em] text-app-text">
              {activeItem ? t(activeItem.th, activeItem.en) : t("พื้นที่ทำงาน", "Workspace")}
            </p>
            <p className="text-[11px] font-semibold text-app-text-sub">{t("จัดการงานของทีมในที่เดียว", "Keep the team aligned in one place")}</p>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <Link href="/search" className="flex h-9 items-center gap-2 rounded-full border border-app-border bg-app-surface px-3.5 text-xs font-bold text-app-text-sub hover:border-app-accent hover:text-app-accent">
              <Icon name="search" size={17} />
              {t("ค้นหา", "Search")}
            </Link>
            <NotificationBell items={notifications} unread={unreadCount} />
            <LocaleToggle />
            <button onClick={() => setProfileOpen(true)} aria-label={t("โปรไฟล์ของฉัน", "My profile")} className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 ring-1 ring-app-border">
              <Image src={avatarSrc} alt="" width={36} height={36} unoptimized={avatarSrc !== "/duck.jpg"} className="h-full w-full object-cover" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="mx-auto min-w-0 max-w-[1500px] px-[18px] pb-28 pt-3 sm:px-6 lg:px-8 lg:pb-8 lg:pt-4 xl:px-10">
          <PageFade>{children}</PageFade>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex items-center overflow-x-auto border-t border-app-border bg-app-surface/95 px-2 py-2.5 backdrop-blur-md [padding-bottom:calc(env(safe-area-inset-bottom,0px)+10px)] lg:hidden" aria-label={t("เมนูมือถือ", "Mobile navigation")}>
        {navItems.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`nav-link flex min-w-[64px] flex-1 flex-col items-center gap-0.5 px-2 py-1 ${active ? "text-app-accent" : "text-app-text-sub"}`}
            >
              <Icon name={item.icon} size={22} />
              <span className="text-[10px] font-bold">{t(item.th, item.en)}</span>
            </Link>
            );
        })}
      </nav>

      {/* Profile sheet */}
      {profileOpen && (
        <>
          <div
            onClick={() => setProfileOpen(false)}
            className="fixed inset-0 z-20 animate-[fade-in_0.15s_ease] bg-black/40"
          />
          <div className="fixed inset-x-0 bottom-0 z-30 animate-[sheet-up_0.2s_ease] rounded-t-[22px] bg-app-surface p-5 shadow-2xl [padding-bottom:calc(env(safe-area-inset-bottom,0px)+20px)] lg:inset-auto lg:right-6 lg:top-20 lg:w-[360px] lg:animate-[fade-in_0.15s_ease] lg:rounded-3xl lg:pb-5 lg:ring-1 lg:ring-app-border">
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-app-border lg:hidden" />
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2">
                <Image src={avatarSrc} alt="" width={44} height={44} unoptimized={avatarSrc !== "/duck.jpg"} className="h-full w-full object-cover" />
              </div>
              <div>
                <p className="text-[15px] font-extrabold text-app-text">{userName}</p>
                <p className="text-xs text-app-text-sub">{roleLabel}</p>
              </div>
            </div>

            <div className="mt-3 flex justify-end lg:hidden">
              <LocaleToggle />
            </div>

            <Link
              href="/profile"
              onClick={() => setProfileOpen(false)}
              className="mt-3.5 flex w-full items-center gap-2.5 border-t border-app-border pt-3.5 text-sm font-bold text-app-text"
            >
              <Icon name="edit" size={20} />
              {t("แก้ไขข้อมูลของฉัน", "Edit my info")}
            </Link>

            {canManageUsers && (
              <Link
                href="/admin"
                onClick={() => setProfileOpen(false)}
                className="mt-3.5 flex w-full items-center gap-2.5 pt-3.5 text-sm font-bold text-app-text"
              >
                <Icon name="shield_person" size={20} />
                {t("จัดการระบบ", "Admin")}
              </Link>
            )}
            <form action={logout}>
              <button type="submit" className="mt-3.5 flex w-full items-center gap-2.5 pt-3.5 text-sm font-bold text-app-danger">
                <Icon name="logout" size={20} />
                {t("ออกจากระบบ", "Log out")}
              </button>
            </form>
          </div>
        </>
      )}

      {/* User-facing guide only — the admin section doesn't need it. */}
      {!pathname.startsWith("/admin") && <FloatingDuckHelp onOpen={() => setHelpOpen(true)} />}
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
