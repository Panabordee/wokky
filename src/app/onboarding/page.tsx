import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";
import type { YearLevel } from "@prisma/client";

// Must match YEAR_BY_PREFIX in src/auth.ts — student-id admission-year
// prefix → year level. Kept inline here (tiny, self-contained) rather than
// a shared module to avoid importing auth into the onboarding page.
const YEAR_BY_PREFIX: Record<string, YearLevel> = {
  "69": "YEAR_1",
  "68": "YEAR_2",
  "67": "YEAR_3",
};

async function setYearLevel(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.email) redirect("/login");

  const yearLevel = formData.get("yearLevel");
  if (yearLevel !== "YEAR_1" && yearLevel !== "YEAR_2" && yearLevel !== "YEAR_3") {
    return;
  }
  await db.user.update({
    where: { email: session.user.email },
    data: { yearLevel: yearLevel as YearLevel },
  });
  redirect("/");
}

const YEAR_OPTIONS: { value: YearLevel; th: string; en: string }[] = [
  { value: "YEAR_1", th: "ปี 1", en: "Year 1" },
  { value: "YEAR_2", th: "ปี 2", en: "Year 2" },
  { value: "YEAR_3", th: "ปี 3", en: "Year 3" },
];

export default async function OnboardingPage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.yearLevel) redirect("/");
  const { t } = await getT();

  // Known student-id prefix → skip the question entirely.
  const email = session.user.email;
  if (!email) redirect("/login");
  const dbUser = await db.user.findUnique({
    where: { email },
    select: { studentId: true },
  });
  const inferred = dbUser?.studentId
    ? YEAR_BY_PREFIX[dbUser.studentId.slice(0, 2)] ?? null
    : null;
  if (inferred) {
    await db.user.update({
      where: { email },
      data: { yearLevel: inferred },
    });
    redirect("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-app-bg px-4 py-10 text-center">
      <section className="flex w-full max-w-2xl flex-col items-center gap-6 rounded-[32px] border border-app-border bg-app-surface p-7 shadow-xl lg:p-10">
      <div>
        <h1 className="text-xl font-bold text-app-text">{t("ก่อนเริ่มใช้งาน บอกเราหน่อยว่าคุณอยู่ชั้นปีไหน", "Before we begin, tell us which year you're in")}</h1>
        <p className="mt-1 text-sm text-app-text-sub">{session.user.name}</p>
      </div>
      <form action={setYearLevel} className="flex flex-wrap justify-center gap-3">
        {YEAR_OPTIONS.map((opt) => (
          <SubmitButton
            key={opt.value}
            name="yearLevel"
            value={opt.value}
            className="rounded-full bg-app-surface px-6 py-3 font-medium text-app-text shadow ring-1 ring-app-border hover:shadow-md"
          >
            {t(opt.th, opt.en)}
          </SubmitButton>
        ))}
      </form>
      </section>
    </main>
  );
}
