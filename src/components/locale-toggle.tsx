"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "./locale-context";
import { LOCALE_COOKIE } from "@/lib/locale-shared";

export function LocaleToggle() {
  const locale = useLocale();
  const router = useRouter();

  function toggle() {
    const next = locale === "th" ? "en" : "th";
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000`;
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={locale === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
      className="locale-toggle flex h-9 items-center gap-1 rounded-full bg-app-surface-2 px-2.5 text-[11px] font-extrabold text-app-text ring-1 ring-app-border"
    >
      <span className={locale === "th" ? "text-app-accent" : "text-app-text-sub"}>ไทย</span>
      <span className="text-app-text-sub">/</span>
      <span className={locale === "en" ? "text-app-accent" : "text-app-text-sub"}>EN</span>
    </button>
  );
}
