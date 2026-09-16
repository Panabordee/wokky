import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getT } from "@/lib/i18n";

export default async function RegistrationClosedPage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.departmentIds.length > 0) redirect("/");
  const { t } = await getT();

  return (
    <main className="flex min-h-screen items-center justify-center bg-app-bg px-4 text-center">
      <section className="w-full max-w-lg rounded-[32px] border border-app-border bg-app-surface p-8 shadow-xl">
      <h1 className="text-xl font-bold text-app-text lg:text-2xl">{t("ปิดรับสมัครแล้ว", "Registration is closed")}</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm text-app-text-sub">
        {t(
          "ขณะนี้ปิดรับสมัคร staff แล้ว กรุณาติดต่อ admin ค่ายเพื่อขอเข้าฝ่ายโดยตรง",
          "Staff registration is currently closed. Please contact the camp president directly to join a department.",
        )}
      </p>
      </section>
    </main>
  );
}
