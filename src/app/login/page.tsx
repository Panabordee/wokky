import Image from "next/image";
import { signIn } from "@/auth";
import { SubmitButton } from "@/components/submit-button";
import { LoginLoading } from "@/components/login-loading";
import { getT } from "@/lib/i18n";
import { PenguMascot, PenguScene, WorkyLoginScene, WorkyCloudSwitch } from "@/components/pengu-mascot";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const { t } = await getT();
  const authConfigured = Boolean(process.env.AUTHENTIK_ISSUER && process.env.AUTHENTIK_CLIENT_ID && process.env.AUTHENTIK_CLIENT_SECRET);
  return (
    <WorkyLoginScene>
      <div className="worky-stardust" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--star-x": `${(i * 37 + 7) % 100}%`, "--star-y": `${(i * 23 + 11) % 100}%`, "--star-delay": `${-i * .8}s` } as React.CSSProperties} />)}</div>
    <main className="pengu-entry">
      <div className="worky-meteors" aria-hidden="true"><i /><i /><i /></div>
      <header className="pengu-entry-brand"><Image src="/brand/nacl-fullname-blue.png" alt="NaCl — Network and Cloud Laboratory" width={242} height={50} className="pengu-nacl-logo" priority /></header>
      <PenguScene>
        <div className="worky-day-sky" aria-hidden="true" />
        <div className="pengu-poster-word" aria-hidden="true"><span className="worky-first-word">wor<span className="worky-ky"><Image src="/brand/worky-network-sticker.png" alt="" width={180} height={180} className="worky-perched-penguin" unoptimized /><span className="worky-k-letter">k</span>y</span></span><span className="worky-second-word">worky</span></div>
        <PenguMascot pose="face" label={t("เล่นกับเพนกวินหน้ากวน", "Play with the cheeky penguin")} />
        <div className="pengu-entry-rest"><Image src="/brand/worky-writing.png" alt="" width={180} height={180} unoptimized /><span className="worky-bulb-glow" aria-hidden="true" /></div>
      </PenguScene>
      <div className="pengu-entry-divider">
        <WorkyCloudSwitch label={t("สลับฉากกลางวัน / กลางคืน", "Switch day / night scene")} />
      </div>
      <div className="pengu-entry-action">
        <h1 className="pengu-entry-title pengu-login-title">Login</h1>
        {authConfigured ? <form action={async () => { "use server"; await signIn("authentik", { redirectTo: "/" }); }}>
          <LoginLoading label={t("กำลังเข้าสู่ระบบ…", "Signing in…")} />
          <SubmitButton hidePendingSpinner pendingText={t("กำลังเข้าสู่ระบบ…", "Signing in…")} className="pengu-entry-button">
            {t("เข้าสู่ระบบด้วย authentik", "Continue with authentik")}<span className="worky-login-arrow" aria-hidden="true">↗</span>
          </SubmitButton>
        </form> : <a href="https://pengu.snowballwy.com/login" className="pengu-entry-button">{t("เข้าสู่ระบบ Worky", "Sign in to Worky")}<span className="worky-login-arrow" aria-hidden="true">↗</span></a>}
        {error && <p role="alert" className="mt-4 rounded-2xl bg-app-danger-soft p-4 text-sm text-app-danger">{error === "deleted" ? t("บัญชีถูกปิดใช้งาน ติดต่อ admin เพื่อกู้คืน", "Account disabled. Contact an admin to restore it.") : t("เข้าใช้งานไม่ได้ ตรวจสอบชื่อจริงใน authentik ให้ตรงกับรายชื่อสมาชิก หรือติดต่อ admin", "Sign-in denied. Check your authentik full name or contact an admin.")}</p>}
        <div className="pengu-login-cloud"><div className="worky-server-scene"><Image src="/brand/worky-server.png" alt={t("แพนกวินดูแล server และ network", "Penguins looking after servers and networks")} width={500} height={500} className="worky-login-server" /><div className="worky-server-lights" aria-hidden="true"><i /><i /><i /></div></div></div>
      </div>
    </main>
    </WorkyLoginScene>
  );
}
