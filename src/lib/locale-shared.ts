// Split out from i18n.ts so client components can import the cookie name
// and type without pulling in next/headers (server-only).
export type Locale = "th" | "en";
export const LOCALE_COOKIE = "locale";
