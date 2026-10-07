import { PageHeadingArt } from "@/components/page-heading-art";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { canManageDepartments } from "@/lib/permissions";
import { createDepartment } from "../../department-actions";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

export default async function NewDepartmentPage() {
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  if (!canManageDepartments({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) notFound();
  const { t } = await getT();

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="form" />{t("เพิ่มฝ่ายใหม่", "Add new department")}</h1>

      <form action={createDepartment} className="mt-4 flex max-w-3xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
        <label htmlFor="department-name" className="text-xs font-bold text-app-text-sub">{t("ชื่อฝ่าย *", "Department name *")}</label>
        <input
          id="department-name"
          type="text"
          name="name"
          placeholder={t("ชื่อฝ่ายใหม่", "New department name")}
          required
          className="rounded-xl border border-app-border bg-app-bg px-3.5 py-2.5 text-sm text-app-text outline-none"
        />
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-app-text-sub">{t("รับสูงสุด (ไม่บังคับ)", "Max capacity (optional)")}</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            name="capacityMax"
            className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-center text-sm text-app-text outline-none"
          />
        </label>
        <SubmitButton pendingText={t("กำลังเพิ่ม...", "Adding...")} className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
          {t("เพิ่มฝ่าย", "Add department")}
        </SubmitButton>
      </form>
    </div>
  );
}
