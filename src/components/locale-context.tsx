"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/locale-shared";

const LocaleContext = createContext<Locale>("th");

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

// Client components: `const t = useT();` then wrap strings as `t("ไทย", "English")`.
export function useT() {
  const locale = useContext(LocaleContext);
  return (th: string, en: string) => (locale === "en" ? en : th);
}
