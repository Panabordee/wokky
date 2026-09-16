import { cookies } from "next/headers";
import { LOCALE_COOKIE, type Locale } from "./locale-shared";

export type { Locale };
export { LOCALE_COOKIE };

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get(LOCALE_COOKIE)?.value === "en" ? "en" : "th";
}

export function translate(locale: Locale, th: string, en: string): string {
  return locale === "en" ? en : th;
}

// Server components: `const { t, locale } = await getT();` then wrap every
// user-facing string as `t("ไทย", "English")`.
export async function getT() {
  const locale = await getLocale();
  return { locale, t: (th: string, en: string) => translate(locale, th, en) };
}
