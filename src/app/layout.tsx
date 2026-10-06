import type { Metadata } from "next";
import localFont from "next/font/local";
import { getLocale } from "@/lib/i18n";
import { LocaleProvider } from "@/components/locale-context";
import "./globals.css";

const inter = localFont({ src: "./fonts/inter-variable.ttf", variable: "--font-inter", weight: "100 900", display: "swap" });
const nunito = localFont({ src: "./fonts/nunito-variable.ttf", variable: "--font-worky", weight: "200 1000", display: "swap" });
const notoSansThai = localFont({ src: "./fonts/noto-sans-thai-variable.ttf", variable: "--font-noto-thai", weight: "100 900", display: "swap" });

export const metadata: Metadata = {
  title: "Worky",
  description: "Lab projects, tasks, and teamwork",
  icons: { icon: "/brand/pengu-avatar.png", apple: "/brand/pengu-avatar.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Worky",
    statusBarStyle: "black-translucent",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${inter.variable} ${notoSansThai.variable} ${nunito.variable} h-full antialiased`}>
      <head><link rel="preload" href="/fonts/material-symbols-outlined.ttf" as="font" type="font/ttf" crossOrigin="anonymous" /></head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
