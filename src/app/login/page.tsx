import Image from "next/image";
import { signIn } from "@/auth";
import { SubmitButton } from "@/components/submit-button";
import { LoginHelp } from "@/components/login-help";
import { getT } from "@/lib/i18n";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const deleted = error === "deleted" || error === "AccessDenied";
  const { t } = await getT();

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-app-bg px-4 py-10 text-center">
      <section className="flex w-full max-w-md flex-col items-center gap-5 rounded-[32px] border border-app-border bg-app-surface p-8 shadow-xl lg:p-10">
        <div className="flex h-[84px] w-[84px] animate-[waddle_2.4s_ease-in-out_infinite] items-center justify-center overflow-hidden rounded-[28px] bg-app-accent-soft ring-1 ring-app-border">
          <Image src="/duck.jpg" alt="wokky" width={84} height={84} priority className="h-full w-full object-cover" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-app-text">wokky</h1>
          <p className="mt-1.5 text-sm text-app-text-sub">{t("แล็บเวอร์ชัน (เข้าสู่ระบบผ่าน authentik)", "Lab variant (sign in via authentik)")}</p>
        </div>
        <form
          action={async () => {
            "use server";
            await signIn("authentik", { redirectTo: "/" });
          }}
        >
          <SubmitButton
            pendingText={t("กำลังพาไป authentik...", "Taking you to authentik...")}
            className="mt-3 flex items-center gap-2.5 rounded-full bg-app-accent px-6 py-3.5 text-[15px] font-bold text-app-accent-text shadow-sm hover:brightness-95"
          >
            {t("เข้าสู่ระบบด้วย authentik", "Sign in with authentik")}
          </SubmitButton>
        </form>
        {error && (
          <p className="flex max-w-xs items-center gap-2 rounded-2xl bg-app-danger-soft px-4 py-2.5 text-[13px] font-semibold text-app-danger">
            {deleted
              ? t("บัญชีนี้ถูกลบออกจากระบบแล้ว — ติดต่อ admin หากต้องการกู้คืน", "This account has been removed — contact an admin to restore it")
              : t("บัญชีนี้ไม่ได้รับอนุญาตเข้าใช้งาน", "This account is not authorized to sign in")}
          </p>
        )}
      </section>
      <LoginHelp />
    </main>
  );
}
