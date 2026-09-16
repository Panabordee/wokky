import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { EXECUTIVE_DEPT_NAME } from "@/lib/org";
import { registerDepartment } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  full: ["ฝ่ายนี้เต็มแล้ว กรุณาเลือกฝ่ายอื่น", "This department is full — please choose another"],
  race: ["มีคนสมัครพร้อมกันพอดี กรุณาลองใหม่อีกครั้ง", "Someone else just registered at the same time — please try again"],
  missing: ["กรุณาเลือกฝ่าย", "Please choose a department"],
  forbidden: ["ไม่สามารถสมัครเข้าฝ่ายนี้ได้", "You can't register for this department"],
};

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.departmentIds.length > 0) redirect("/");
  const { t, locale } = await getT();

  // ฝ่ายบริหาร is reserved for the president/vice-president (see
  // ensureExecutiveDepartment) — not something a new member can self-join.
  const departments = await db.department.findMany({
    where: { name: { not: EXECUTIVE_DEPT_NAME } },
    include: { _count: { select: { members: { where: { user: { deletedAt: null } } } } } },
    orderBy: { name: "asc" },
  });

  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-app-bg px-4 py-10 text-center">
      <section className="flex w-full max-w-3xl flex-col items-center gap-6 rounded-[32px] border border-app-border bg-app-surface p-6 shadow-xl lg:p-10">
      <div>
        <h1 className="text-xl font-bold text-app-text">{t("ลงทะเบียนเข้าฝ่าย", "Register for a department")}</h1>
        <p className="mt-1 text-sm text-app-text-sub">{session.user.name} — {t("เลือกฝ่ายที่อยากทำงานด้วย", "choose a department to join")}</p>
      </div>

      {errorMessage && (
        <p className="rounded bg-app-danger-soft px-4 py-2 text-sm font-medium text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      <form action={registerDepartment} className="grid w-full gap-2 sm:grid-cols-2">
        {departments.map((dept) => {
          const full = dept.capacityMax !== null && dept._count.members >= dept.capacityMax;
          const capacityText =
            dept.capacityMax !== null
              ? locale === "en"
                ? `${dept._count.members}/${dept.capacityMax} people`
                : `${dept._count.members}/${dept.capacityMax} คน`
              : dept.capacityMin !== null
                ? t(`ต้องการประมาณ ${dept.capacityMin} คน`, `Needs about ${dept.capacityMin} people`)
                : t(`${dept._count.members} คน`, `${dept._count.members} people`);
          return (
            <label
              key={dept.id}
              className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-3 text-left text-sm ${
                full
                  ? "cursor-not-allowed border-app-border bg-app-surface-2/50 text-app-text-sub"
                  : "cursor-pointer border-app-border bg-app-surface text-app-text hover:bg-app-bg"
              }`}
            >
              <span className="flex items-center gap-2">
                <input type="radio" name="departmentId" value={dept.id} disabled={full} required />
                {dept.name}
              </span>
              <span className="text-xs">{full ? t("เต็มแล้ว", "Full") : capacityText}</span>
            </label>
          );
        })}

        <SubmitButton
          pendingText={t("กำลังสมัคร...", "Registering...")}
          className="mt-2 rounded-xl bg-app-accent px-4 py-3 text-sm font-bold text-app-accent-text hover:brightness-90 sm:col-span-2"
        >
          {t("ยืนยันเข้าฝ่าย", "Confirm registration")}
        </SubmitButton>
      </form>
      </section>
    </main>
  );
}
