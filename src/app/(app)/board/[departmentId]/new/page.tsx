import { PageHeadingArt } from "@/components/page-heading-art";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canAccessDepartmentBoard } from "@/lib/permissions";
import { createBoardItem } from "../../actions";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

export default async function NewBoardItemPage({ params }: PageProps<"/board/[departmentId]/new">) {
  const { departmentId } = await params;
  const session = await auth();
  if (!session) return null; // proxy already guards this route

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canAccessDepartmentBoard(user, departmentId)) notFound();

  const department = await db.department.findUnique({ where: { id: departmentId } });
  if (!department) notFound();
  const { t } = await getT();

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="form" />{t("เพิ่มรายการ", "Add item")}: {department.name}</h1>

      <form
        action={createBoardItem}
        encType="multipart/form-data"
        className="mt-4 flex max-w-3xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6"
      >
        <input type="hidden" name="departmentId" value={departmentId} />
        <label htmlFor="board-item-title" className="text-xs font-bold text-app-text-sub">{t("ชื่อรายการ *", "Item name *")}</label>
        <input
          id="board-item-title"
          type="text"
          name="title"
          placeholder={t("ชื่อไฟล์/ลิงก์ใหม่", "New file/link name")}
          required
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <input
          type="text"
          name="tags"
          placeholder={t("แท็ก คั่นด้วยจุลภาค (ไม่บังคับ)", "Tags, comma-separated (optional)")}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <fieldset className="flex gap-2">
          <label className="flex-1 cursor-pointer rounded-full border border-app-border bg-app-bg px-3.5 py-2 text-center text-xs font-bold text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent has-[:checked]:text-app-accent-text">
            <input type="radio" name="itemType" value="FILE" defaultChecked className="sr-only" />
            {t("อัปโหลดไฟล์", "Upload file")}
          </label>
          <label className="flex-1 cursor-pointer rounded-full border border-app-border bg-app-bg px-3.5 py-2 text-center text-xs font-bold text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent has-[:checked]:text-app-accent-text">
            <input type="radio" name="itemType" value="LINK" className="sr-only" />
            {t("แปะลิงก์", "Paste link")}
          </label>
        </fieldset>
        <label data-input-kind="file" className="flex flex-col gap-2 text-xs font-bold text-app-text-sub">{t("ไฟล์", "File")}<input type="file" name="file" className="text-sm text-app-text" /></label>
        <label data-input-kind="link" htmlFor="board-item-url" className="text-xs font-bold text-app-text-sub">{t("ลิงก์", "Link")}</label>
        <input
          id="board-item-url"
          data-input-kind="link"
          type="url"
          name="externalUrl"
          placeholder={t("https://... (ถ้าเลือกแปะลิงก์)", "https://... (if pasting a link)")}
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
        />
        <SubmitButton pendingText={t("กำลังอัปโหลด...", "Uploading...")} className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
          {t("เพิ่ม", "Add")}
        </SubmitButton>
      </form>
    </div>
  );
}
