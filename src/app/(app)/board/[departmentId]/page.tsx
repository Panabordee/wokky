import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canAccessDepartmentBoard, canPublishBoardItem } from "@/lib/permissions";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { publishBoardItem, deleteBoardItem } from "../actions";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  filetype: ["อนุญาตเฉพาะไฟล์ PDF, Excel (.xls .xlsx) หรือ Word (.doc .docx) เท่านั้น", "Only PDF, Excel (.xls .xlsx), or Word (.doc .docx) files are allowed"],
  filesize: ["ไฟล์ใหญ่เกินไป ขนาดไม่เกิน 10MB", "File is too large — max 10MB"],
};

export default async function DepartmentBoardPage({
  params,
  searchParams,
}: PageProps<"/board/[departmentId]">) {
  const { departmentId } = await params;
  const { q, error } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route

  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] ?? null : null;
  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  if (!canAccessDepartmentBoard(user, departmentId)) notFound();
  const canPublish = canPublishBoardItem(user, { departmentId });
  const { t } = await getT();

  const [department, myDepartments] = await Promise.all([
    db.department.findUnique({ where: { id: departmentId } }),
    db.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!department) notFound();
  const accessibleDepartments = myDepartments.filter((d) => canAccessDepartmentBoard(user, d.id));

  const search = typeof q === "string" ? q.trim() : "";
  const items = await db.boardItem.findMany({
    where: {
      departmentId,
      ...(search
        ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { tags: { has: search } }] }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="app-page">
      <div className="app-page-header">
        <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="board" />{t("ไฟล์และข้อมูล", "Files & Info")}</h1>
        <Link
          href={`/board/${departmentId}/new`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-app-accent text-app-accent-text"
        >
          <Icon name="add" size={22} />
        </Link>
      </div>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      <div className="worky-board-departments mt-3.5 flex gap-1 rounded-2xl bg-app-surface-2 p-1 lg:w-fit">
        <Link href="/board" className="flex-shrink-0 rounded-xl px-3.5 py-2 text-center text-xs font-bold text-app-text-sub transition-colors hover:bg-app-surface hover:text-app-text">
          {t("ไฟล์กลาง", "Central files")}
        </Link>
        {accessibleDepartments.map((d) => (
          <Link
            key={d.id}
            href={`/board/${d.id}`}
            aria-current={d.id === departmentId ? "page" : undefined}
            className={`flex-shrink-0 rounded-xl px-3.5 py-2 text-center text-xs font-bold transition-colors hover:bg-app-surface hover:text-app-text ${
              d.id === departmentId ? "bg-app-surface text-app-text" : "text-app-text-sub"
            }`}
          >
            {d.name}
          </Link>
        ))}
      </div>

      <form className="mt-3.5" action={`/board/${departmentId}`}>
        <input
          type="text"
          name="q"
          defaultValue={search}
          placeholder={t("ค้นหาชื่อไฟล์หรือแท็ก", "Search by file name or tag")}
          className="w-full rounded-xl border border-app-border bg-app-surface px-3.5 py-2.5 text-sm text-app-text outline-none"
        />
      </form>

      <div className="mt-5 grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-3 rounded-2xl bg-app-surface px-3.5 py-3">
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
              {item.tags.length > 0 && <p className="mt-0.5 truncate text-[11px] text-app-text-sub">{item.tags.join(", ")}</p>}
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
            {item.isPublished ? (
              <span className="flex-shrink-0 rounded-full bg-app-success-soft px-2 py-1 text-[10px] font-bold text-app-success">
                {t("เผยแพร่แล้ว", "Published")}
              </span>
            ) : (
              canPublish && (
                <form action={publishBoardItem} className="flex-shrink-0">
                  <input type="hidden" name="id" value={item.id} />
                  <SubmitButton pendingText="..." className="rounded-lg bg-app-accent-soft px-2.5 py-1.5 text-[11px] font-bold text-app-accent">
                    {t("เผยแพร่", "Publish")}
                  </SubmitButton>
                </form>
              )
            )}
            <form action={deleteBoardItem} className="flex-shrink-0">
              <input type="hidden" name="id" value={item.id} />
              <ConfirmSubmit  className="text-app-danger">
                <Icon name="delete" size={18} />
              </ConfirmSubmit>
            </form>
          </div>
        ))}
        {items.length === 0 && <EmptyState icon="folder_open" title={t("ยังไม่มีรายการ", "No items yet")} />}
      </div>
    </div>
  );
}
