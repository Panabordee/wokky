import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { ADMIN_ROLES, canAccessDepartmentBoard } from "@/lib/permissions";
import { createBoardItem, deleteBoardItem } from "./actions";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { displayName } from "@/lib/display-name";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  filetype: ["อนุญาตเฉพาะไฟล์ PDF, Excel (.xls .xlsx) หรือ Word (.doc .docx) เท่านั้น", "Only PDF, Excel (.xls .xlsx), or Word (.doc .docx) files are allowed"],
  filesize: ["ไฟล์ใหญ่เกินไป ขนาดไม่เกิน 10MB", "File is too large — max 10MB"],
};

export default async function CentralBoardPage({ searchParams }: PageProps<"/board">) {
  const { error, q } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t } = await getT();

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] ?? null : null;
  const query = typeof q === "string" ? q.trim() : "";

  const [allPublished, departments] = await Promise.all([
    db.boardItem.findMany({
      where: { isPublished: true, ...(ADMIN_ROLES.includes(user.orgRole) ? {} : { OR: [{ departmentId: null }, { departmentId: { in: user.departmentIds } }] }) },
      include: { department: true, uploadedBy: true },
      orderBy: { publishedAt: "desc" },
    }),
    db.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  const publishedItems = query
    ? allPublished.filter(
        (i) =>
          i.title.toLowerCase().includes(query.toLowerCase()) ||
          i.tags.some((tag) => tag.toLowerCase().includes(query.toLowerCase())),
      )
    : allPublished;

  const myDepartments = departments.filter((d) => canAccessDepartmentBoard(user, d.id));

  return (
    <div className="app-page">
      <details className="group" open={errorMessage ? true : undefined}>
        <summary aria-label={t("เปิดฟอร์มอัปโหลดไฟล์กลาง", "Open central file upload form")} className="flex cursor-pointer select-none list-none items-center justify-between rounded-2xl px-3 py-2 transition-colors hover:bg-app-surface-2 [&::-webkit-details-marker]:hidden">
          <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="board" />{t("ไฟล์และข้อมูล", "Files & Info")}</h1>
          <span
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-app-accent text-app-accent-text"
            title={t("อัปโหลดไปยังไฟล์กลาง", "Upload to central files")}
          >
            <Icon name="add" size={22} />
          </span>
        </summary>

        {/* Central upload — open to every signed-in user (requested). File
            types restricted to PDF/Excel/Word, enforced server-side too. */}
        <form action={createBoardItem} className="mt-3 grid gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:grid-cols-2">
          <input type="hidden" name="departmentId" value="central" />
          <input type="hidden" name="itemType" value="FILE" />
          <input
            type="text"
            name="title"
            placeholder={t("ชื่อรายการ", "Item name")}
            required
            className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          />
          <input
            type="text"
            name="tags"
            placeholder={t("แท็ก คั่นด้วยจุลภาค (ไม่บังคับ)", "Tags, comma-separated (optional)")}
            className="rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text outline-none"
          />
          <input
            type="file"
            name="file"
            required
            accept=".pdf,.xls,.xlsx,.doc,.docx"
            className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text file:mr-3 file:rounded-lg file:border-0 file:bg-app-accent-soft file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-app-accent lg:col-span-2"
          />
          <p className="text-[11px] text-app-text-sub lg:col-span-2">{t("อนุญาตเฉพาะ PDF / Excel / Word", "Only PDF / Excel / Word allowed")}</p>
          <SubmitButton pendingText={t("กำลังอัปโหลด...", "Uploading...")} className="justify-self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
            {t("อัปโหลด", "Upload")}
          </SubmitButton>
        </form>
      </details>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      <form action="/board" className="mt-4 flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface px-3.5 py-2.5 shadow-sm lg:max-w-xl">
        <Icon name="search" size={18} className="text-app-text-sub" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={t("ค้นหาไฟล์ / แท็ก...", "Search files / tags...")}
          className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-sub"
        />
        {query && (
          <Link href="/board" className="text-app-text-sub">
            <Icon name="close" size={18} />
          </Link>
        )}
      </form>


      <div className="worky-board-departments mt-3.5 flex gap-1 rounded-2xl bg-app-surface-2 p-1 lg:w-fit">
        <span aria-current="page" className="flex-shrink-0 rounded-xl bg-app-surface px-3.5 py-2 text-center text-xs font-bold text-app-text">
          {t("ไฟล์กลาง", "Central files")}
        </span>
        {myDepartments.map((d) => (
          <Link
            key={d.id}
            href={`/board/${d.id}`}
            className="flex-shrink-0 rounded-xl px-3.5 py-2 text-center text-xs font-bold text-app-text-sub transition-colors hover:bg-app-surface hover:text-app-text"
          >
            {d.name}
          </Link>
        ))}
      </div>

      <div className="mt-5 grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {publishedItems.map((item) => (
          <div key={item.id} className="hover-lift flex items-center gap-3 rounded-2xl bg-app-surface px-3.5 py-3">
            <Icon name={item.type === "LINK" ? "link" : "description"} size={20} className="text-app-text-sub" />
            <div className="min-w-0 flex-1">
              {item.type === "LINK" ? (
                <a href={item.externalUrl ?? "#"} target="_blank" rel="noreferrer" className="truncate text-sm font-bold text-app-text">
                  {item.title}
                </a>
              ) : (
                <a href={`/api/board-files/${item.id}`} target="_blank" rel="noreferrer" className="truncate text-sm font-bold text-app-text">
                  {item.title}
                </a>
              )}
              <p className="mt-0.5 truncate text-[11px] text-app-text-sub">
                {item.department?.name ?? t("ไฟล์กลาง", "Central files")} · {t("โดย", "by")} {displayName(item.uploadedBy)}
                {item.tags.length > 0 && ` · ${item.tags.join(", ")}`}
              </p>
            </div>
            {item.type === "FILE" && (
              <a
                href={`/api/board-files/${item.id}?download=1`}
                className="flex-shrink-0 rounded-lg p-1.5 text-app-text-sub hover:bg-app-accent-soft hover:text-app-accent"
                aria-label={t(`ดาวน์โหลด ${item.title}`, `Download ${item.title}`)}
              >
                <Icon name="download" size={18} />
              </a>
            )}
            {(item.uploadedById === session.user.id || user.orgRole === "PRESIDENT" || user.orgRole === "VICE_PRESIDENT") && (
              <form action={deleteBoardItem} className="flex-shrink-0">
                <input type="hidden" name="id" value={item.id} />
                <ConfirmSubmit className="text-app-text-sub hover:text-app-danger" ariaLabel={t("ลบรายการ", "Delete item")}>
                  <Icon name="delete" size={18} />
                </ConfirmSubmit>
              </form>
            )}
          </div>
        ))}
        {publishedItems.length === 0 && (
          <EmptyState icon="folder_open" title={t("ยังไม่มีรายการ", "No items yet")} hint={t("อัปโหลดไฟล์แรกด้านบนได้เลย", "Upload the first file using the form above")} />
        )}
      </div>
    </div>
  );
}
