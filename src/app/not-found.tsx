import Image from "next/image";
import Link from "next/link";
import { getT } from "@/lib/i18n";

export default async function NotFound() {
  const { t } = await getT();
  return <main className="worky-feedback-page">
    <Link href="/" aria-label={t("กลับหน้าแรก", "Back to home")} className="worky-feedback-logo"><Image src="/brand/nacl-fullname-blue.png" alt="Network And Cloud Laboratory" width={300} height={70} /></Link>
    <div className="worky-feedback-card">
      <p className="worky-feedback-code" aria-hidden="true">404</p>
      <Image src="/brand/pengu-lost.png" alt="" width={230} height={230} className="worky-feedback-penguin" />
      <h1>{t("หลงทางแล้ว", "A little lost")}</h1>
      <p>{t("ไม่พบหน้าที่กำลังหา", "We couldn't find this page")}</p>
      <Link href="/" className="worky-feedback-action">{t("กลับหน้าแรก", "Back to home")} <span aria-hidden="true">↗</span></Link>
    </div>
  </main>;
}
