"use client";
import Image from "next/image";
import Link from "next/link";
import { useT } from "@/components/locale-context";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return <main className="worky-feedback-page">
    <div className="worky-feedback-card">
      <Image src="/brand/pengu-v2/cry.png" alt="" width={200} height={200} className="worky-feedback-penguin" />
      <h1>{t("โหลดหน้านี้ไม่ได้", "Couldn't load this page")}</h1>
      <p>{t("ลองอีกครั้งได้เลย", "Let's try again")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="worky-feedback-action">{t("ลองใหม่", "Try again")}</button>
        <Link href="/" className="worky-feedback-secondary">{t("กลับหน้าแรก", "Back to home")}</Link>
      </div>
    </div>
  </main>;
}
