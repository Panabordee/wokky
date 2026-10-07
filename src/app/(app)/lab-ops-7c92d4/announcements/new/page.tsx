import { PageHeadingArt } from "@/components/page-heading-art";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { canAnnounce } from "@/lib/permissions";
import { postAnnouncement } from "../../announcement-actions";
import { Icon } from "@/components/icon";
import { DateTimeField } from "@/components/date-time-field";
import { SubmitButton } from "@/components/submit-button";
import { getT } from "@/lib/i18n";

const ERROR_MESSAGES: Record<string, [string, string]> = {
  filetype: ["อนุญาตเฉพาะไฟล์ PDF, Excel (.xls .xlsx) หรือ Word (.doc .docx) เท่านั้น", "Only PDF, Excel (.xls .xlsx), or Word (.doc .docx) files are allowed"],
};

export default async function NewAnnouncementPage({ searchParams }: PageProps<"/lab-ops-7c92d4/announcements/new">) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  if (!canAnnounce({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) notFound();
  const errorMessage = typeof error === "string" ? ERROR_MESSAGES[error] ?? null : null;
  const { t } = await getT();

  return (
    <div className="app-page">
      <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="form" />{t("ประกาศใหม่", "New announcement")}</h1>

      {errorMessage && (
        <p className="mt-3 rounded-xl bg-app-danger-soft px-4 py-2.5 text-sm font-bold text-app-danger ring-1 ring-app-danger">
          {t(...errorMessage)}
        </p>
      )}

      <form action={postAnnouncement} className="mt-4 flex max-w-3xl flex-col gap-3 rounded-2xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
        <label htmlFor="announcement-text" className="text-xs font-bold text-app-text-sub">{t("ประกาศ *", "Announcement *")}</label>
        <textarea
          id="announcement-text"
          name="text"
          placeholder={t("พิมพ์ประกาศ...", "Write an announcement...")}
          required
          rows={4}
          className="rounded-xl border border-app-border bg-app-bg px-3.5 py-2.5 text-sm text-app-text outline-none"
        />
        <label htmlFor="announcement-file" className="text-xs font-bold text-app-text-sub">{t("ไฟล์แนบ (ไม่บังคับ)", "Attachment (optional)")}</label>
        <input
          id="announcement-file"
          type="file"
          name="file"
          accept=".pdf,.xls,.xlsx,.doc,.docx"
          className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text file:mr-3 file:rounded-lg file:border-0 file:bg-app-accent-soft file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-app-accent"
        />
        <DateTimeField name="expiresAt" label={t("แสดงถึงวันที่", "Show until")} optional />
        <SubmitButton pendingText={t("กำลังโพสต์...", "Posting...")} className="self-start rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="campaign" size={17} />
            {t("โพสต์", "Post")}
          </span>
        </SubmitButton>
      </form>
    </div>
  );
}
