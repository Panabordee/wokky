"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "./icon";
import { logout } from "@/app/(app)/actions";
import { NotificationBell, type NotificationItem } from "./notification-bell";
import { PageFade } from "./page-fade";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useT } from "./locale-context";
import { LocaleToggle } from "./locale-toggle";
import { AdminViewToggle } from "./admin-view-toggle";

const NAV_ITEMS = [
  { href: "/", icon: "home", th: "หน้าแรก", en: "Home" },
  { href: "/projects", icon: "view_kanban", th: "โปรเจกต์", en: "Projects" },
  { href: "/tasks", icon: "checklist", th: "งาน", en: "Tasks" },
  { href: "/calendar", icon: "calendar_month", th: "ปฏิทิน", en: "Calendar" },
  { href: "/meetings", icon: "groups", th: "ประชุม", en: "Meetings" },
  { href: "/board", icon: "folder_open", th: "ไฟล์", en: "Files" },
  { href: "/requests", icon: "support_agent", th: "แจ้งปัญหา", en: "Issues" },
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
  isRealAdmin = false,
  viewAsUser = false,
  notifications,
  unreadCount,
  children,
}: {
  userName: string;
  avatarSrc: string;
  orgRole: string;
  canManageUsers: boolean;
  isRealAdmin?: boolean;
  viewAsUser?: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scene, setScene] = useState<"auto" | "day" | "night">("auto");
  const toggleScene = () => setScene(current => {
    const night = current === "night" || (current === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    return night ? "day" : "night";
  });
  const mobileMenuTrigger = useRef<HTMLButtonElement>(null);
  const profileTrigger = useRef<HTMLButtonElement | null>(null);
  const openProfile = (event: React.MouseEvent<HTMLButtonElement>) => {
    profileTrigger.current = event.currentTarget;
    setProfileOpen(true);
  };
  const closeProfile = () => {
    setProfileOpen(false);
    profileTrigger.current?.focus();
  };
  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    mobileMenuTrigger.current?.focus();
  };
  useBodyScrollLock(profileOpen || mobileMenuOpen);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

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
    ? [...NAV_ITEMS, { href: "/lab-ops-7c92d4", icon: "shield_person", th: "จัดการระบบ", en: "Admin" }]
    : NAV_ITEMS;

  const activeItem = [...navItems]
    .reverse()
    .find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
  const roleLabel = t(...(ROLE_LABEL[orgRole] ?? [orgRole, orgRole]));

  return (
    <div data-scene={scene} className="pengu-app-shell worky-workspace min-h-screen lg:grid lg:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(0,1fr)]">
      <div className="worky-workspace-sky" aria-hidden="true"><i /><i /><i /></div>
      {/* Desktop-first workspace rail. */}
      <aside className="pengu-app-rail hidden border-r border-app-border bg-app-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-5">
        <Link href="/" className="worky-rail-brand flex items-center gap-3 px-2" aria-label={t("กลับหน้าแรก", "Back to home")}>
          <Image src="/brand/nacl-fullname-blue.png" alt="Network And Cloud Laboratory" width={240} height={64} className="worky-lab-logo" unoptimized />
          <div>
            <span className="worky-wordmark block text-lg font-extrabold tracking-[-0.03em] text-app-text">Worky</span>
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

        <div className="worky-rail-illustration" aria-hidden="true"><Image src="/brand/worky-writing.png" alt="" width={180} height={150} unoptimized /></div>
        <div className="mt-auto border-t border-app-border pt-4">
          <button
            onClick={openProfile}
            className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:bg-app-surface-2"
            aria-label={t("เปิดโปรไฟล์ของฉัน", "Open my profile")}
          >
            <span className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 ring-1 ring-app-border">
              <Image src={avatarSrc} alt="" width={40} height={40} unoptimized={avatarSrc !== "/brand/pengu-avatar.png"} className="h-full w-full object-cover" />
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
          <Link href="/" className="worky-mobile-brand flex items-center gap-2.5" aria-label={t("กลับหน้าแรก", "Back to home")}>
            <Image src="/brand/nacl-fullname-blue.png" alt="Network And Cloud Laboratory" width={140} height={40} className="worky-lab-logo" unoptimized />
            <span className="worky-wordmark text-[15px] font-extrabold text-app-text">Worky</span>
          </Link>
          <div className="flex-1" />
          <button type="button" onClick={toggleScene} className="worky-scene-toggle" aria-label={t("สลับกลางวัน / กลางคืน", "Switch day / night")}><Icon name="cloud" size={21} /></button>
          <Link href="/search" aria-label={t("ค้นหา", "Search")} className="flex h-9 w-9 items-center justify-center rounded-full bg-app-surface-2 text-app-text ring-1 ring-app-border">
            <Icon name="search" size={19} />
          </Link>
          <NotificationBell items={notifications} unread={unreadCount} />
          <LocaleToggle />
          <button onClick={openProfile} aria-label={t("โปรไฟล์ของฉัน", "My profile")} className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 ring-1 ring-app-border">
            <Image src={avatarSrc} alt="" width={36} height={36} unoptimized={avatarSrc !== "/brand/pengu-avatar.png"} className="h-full w-full object-cover" />
          </button>
        </header>

        {/* Desktop utility bar keeps global actions visible without crowding pages. */}
        <header className="sticky top-0 z-10 hidden h-20 items-center border-b border-app-border bg-app-bg/90 px-8 backdrop-blur-md lg:flex xl:px-10">
          <div>
            <p className="text-lg font-extrabold tracking-[-0.025em] text-app-text">
              {activeItem ? t(activeItem.th, activeItem.en) : t("พื้นที่ทำงาน", "Workspace")}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <button type="button" onClick={toggleScene} className="worky-scene-toggle" aria-label={t("สลับกลางวัน / กลางคืน", "Switch day / night")}><Icon name="cloud" size={21} /></button>
            <Link href="/search" className="flex h-9 items-center gap-2 rounded-full border border-app-border bg-app-surface px-3.5 text-xs font-bold text-app-text-sub hover:border-app-accent hover:text-app-accent">
              <Icon name="search" size={17} />
              {t("ค้นหา", "Search")}
            </Link>
            <NotificationBell items={notifications} unread={unreadCount} />
            <LocaleToggle />
            <button onClick={openProfile} aria-label={t("โปรไฟล์ของฉัน", "My profile")} className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2 ring-1 ring-app-border">
              <Image src={avatarSrc} alt="" width={36} height={36} unoptimized={avatarSrc !== "/brand/pengu-avatar.png"} className="h-full w-full object-cover" />
            </button>
          </div>
        </header>

        {isRealAdmin && <div className="flex justify-end px-[18px] pt-3 sm:px-6 lg:px-8 xl:px-10"><AdminViewToggle viewAsUser={viewAsUser} /></div>}
        {/* Page content */}
        <main className="mx-auto min-w-0 max-w-[1500px] px-[18px] pb-28 pt-3 sm:px-6 lg:px-8 lg:pb-8 lg:pt-4 xl:px-10">
          <PageFade>{children}</PageFade>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex items-center border-t border-app-border bg-app-surface/95 px-2 py-2.5 backdrop-blur-md [padding-bottom:calc(env(safe-area-inset-bottom,0px)+10px)] lg:hidden" aria-label={t("เมนูมือถือ", "Mobile navigation")}>
        {navItems.slice(0, 4).map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`nav-link flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1 ${active ? "text-app-accent" : "text-app-text-sub"}`}
            >
              <Icon name={item.icon} size={22} />
              <span className="text-[10px] font-bold">{t(item.th, item.en)}</span>
            </Link>
            );
        })}
        <button ref={mobileMenuTrigger} type="button" aria-expanded={mobileMenuOpen} aria-controls="mobile-more-menu" onClick={() => setMobileMenuOpen(true)} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1 ${navItems.slice(4).some(item => pathname.startsWith(item.href)) ? "text-app-accent" : "text-app-text-sub"}`}>
          <Icon name="more_horiz" size={22} /><span className="text-[10px] font-bold">{t("เพิ่มเติม", "More")}</span>
        </button>
      </nav>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/40 lg:hidden" onClick={closeMobileMenu}>
          <section id="mobile-more-menu" role="dialog" aria-modal="true" aria-label={t("เมนูเพิ่มเติม", "More navigation")} className="w-full rounded-t-3xl border border-app-border bg-app-surface p-5 [padding-bottom:calc(env(safe-area-inset-bottom,0px)+20px)]" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === "Escape") closeMobileMenu(); if (event.key === "Tab") { const controls = event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]"); const first = controls[0]; const last = controls[controls.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } } }}>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-bold text-app-text">{t("เพิ่มเติม", "More")}</h2><button type="button" autoFocus aria-label={t("ปิดเมนู", "Close menu")} onClick={closeMobileMenu} className="grid h-10 w-10 place-items-center rounded-full bg-app-surface-2 text-app-text"><Icon name="close" size={20} /></button></div>
            <div className="grid grid-cols-2 gap-2">
              {navItems.slice(4).map(item => <Link key={item.href} href={item.href} onClick={closeMobileMenu} aria-current={pathname.startsWith(item.href) ? "page" : undefined} className={`flex min-h-14 items-center gap-3 rounded-2xl p-3 text-sm font-bold ${pathname.startsWith(item.href) ? "bg-app-accent-soft text-app-accent" : "bg-app-surface-2 text-app-text"}`}><Icon name={item.icon} size={22} />{t(item.th, item.en)}</Link>)}
            </div>
          </section>
        </div>
      )}

      {/* Profile sheet */}
      {profileOpen && (
        <>
          <div
            onClick={closeProfile}
            className="fixed inset-0 z-20 animate-[fade-in_0.15s_ease] bg-black/40"
          />
          <div role="dialog" aria-modal="true" aria-label={t("โปรไฟล์ของฉัน", "My profile")} onKeyDown={event => { if (event.key === "Escape") closeProfile(); if (event.key === "Tab") { const controls = event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]"); const first = controls[0]; const last = controls[controls.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } } }} className="fixed inset-x-0 bottom-0 z-30 max-h-[85svh] overflow-y-auto rounded-t-[22px] bg-app-surface p-5 shadow-2xl [padding-bottom:calc(env(safe-area-inset-bottom,0px)+20px)] lg:inset-auto lg:right-6 lg:top-20 lg:w-[360px] lg:rounded-3xl lg:pb-5 lg:ring-1 lg:ring-app-border">
            <button type="button" autoFocus aria-label={t("ปิดโปรไฟล์", "Close profile")} onClick={closeProfile} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-app-surface-2 text-app-text"><Icon name="close" size={20} /></button>
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-app-border lg:hidden" />
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2">
                <Image src={avatarSrc} alt="" width={44} height={44} unoptimized={avatarSrc !== "/brand/pengu-avatar.png"} className="h-full w-full object-cover" />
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
                href="/lab-ops-7c92d4"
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
    </div>
  );
}
