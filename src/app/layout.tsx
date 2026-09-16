import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import { getLocale } from "@/lib/i18n";
import { LocaleProvider } from "@/components/locale-context";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const notoSansThai = Noto_Sans_Thai({ variable: "--font-noto-thai", subsets: ["thai", "latin"] });

export const metadata: Metadata = {
  title: "wokky",
  description: "Camp Task Management",
  icons: { icon: "/duck.jpg", apple: "/duck.jpg" },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "wokky",
    statusBarStyle: "black-translucent",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${inter.variable} ${notoSansThai.variable} h-full antialiased`}>
      <head>
        {/* Icon font used by the .ic class — matches the Claude Design mockup
            (checkpedfrontend.zip), which uses Material Symbols Outlined
            throughout instead of emoji/SVG icons. App Router: this is the
            idiomatic place for it (no pages/_document). */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router has no pages/_document */ }
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
