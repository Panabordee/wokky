import Image from "next/image";
import { Icon } from "@/components/icon";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { updateNickname, clearAvatar, unlinkDiscord } from "./actions";
import { AvatarCrop } from "@/components/avatar-crop";
import { DiscordLinkButton } from "@/components/discord-link-button";
import { SubmitButton } from "@/components/submit-button";
import { SuccessToast } from "@/components/success-toast";
import { getT } from "@/lib/i18n";

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t } = await getT();
  const { error } = await searchParams;
  const errorMessage =
    error === "filetype"
      ? t("รองรับเฉพาะ JPG / PNG / WebP", "Only JPG / PNG / WebP are supported")
      : error === "filesize"
        ? t("ไฟล์ใหญ่เกิน 5MB", "File exceeds 5MB")
        : null;

  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    include: { departments: { include: { department: true } }, discordLink: true },
  });

  return (
    <div className="app-page">
      <div className="mx-auto max-w-3xl rounded-[22px] border border-app-border bg-app-surface p-5 shadow-sm lg:p-6">
        <h1 className="text-lg font-extrabold text-app-text lg:text-2xl">{t("แก้ไขข้อมูลของฉัน", "Edit my info")}</h1>
        {errorMessage && (
          <p className="mt-3 rounded-xl bg-app-danger-soft px-3.5 py-2.5 text-xs font-bold text-app-danger ring-1 ring-app-danger">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex items-center gap-3.5">
          <Image
            src={user.avatarUrl ? `/api/avatars/${user.id}` : "/duck.jpg"}
            alt=""
            width={64}
            height={64}
            unoptimized={!!user.avatarUrl}
            className="h-16 w-16 rounded-full object-cover"
          />
          <div>
            <p className="text-sm font-bold text-app-text">{user.name}</p>
            <p className="text-xs text-app-text-sub">{user.email}</p>
          </div>
        </div>

        {user.avatarUrl && (
          <form action={clearAvatar} className="mt-2 flex justify-start">
            <SubmitButton className="text-[11px] font-bold text-app-text-sub underline">
              {t("ใช้รูปเป็ดแทน", "Use the duck photo instead")}
            </SubmitButton>
          </form>
        )}

        <details className="group mt-3">
          <summary className="inline-flex cursor-pointer select-none list-none items-center gap-1 text-[11px] font-bold text-app-accent [&::-webkit-details-marker]:hidden">
            <Icon name="photo_camera" size={14} />
            {t("อัปโหลดรูปโปรไฟล์", "Upload a profile photo")}
            <Icon name="expand_more" size={13} className="chev" />
          </summary>
          <div className="mt-2 flex flex-col gap-2 rounded-xl bg-app-surface-2 p-3">
            <AvatarCrop />
            <p className="text-[10px] text-app-text-sub">
              {t(
                "JPG / PNG / WebP ไม่เกิน 5MB — ครอปเป็นสี่เหลี่ยมก่อนบันทึก ใช้แสดงในคอมเมนต์และข้อมูลตัวเอง",
                "JPG / PNG / WebP up to 5MB — cropped square before saving, shown on comments and your profile",
              )}
            </p>
          </div>
        </details>

        <form action={updateNickname} className="mt-4 flex flex-col gap-4">
          <label className="text-xs font-bold text-app-text-sub">
            {t("ชื่อเล่น", "Nickname")}
            <input
              type="text"
              name="nickname"
              defaultValue={user.nickname ?? ""}
              placeholder={t("ตั้งชื่อเล่นที่อยากให้คนอื่นเห็น", "Set the nickname you want others to see")}
              className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-app-text"
            />
          </label>

          <p className="text-xs text-app-text-sub">
            {t("รหัสนักศึกษา", "Student ID")}: {user.studentId ?? "-"}
            <br />
            {t("ฝ่าย", "Department")}: {user.departments.map((d) => d.department.name).join(", ") || t("ยังไม่มีฝ่าย", "No department yet")}
          </p>

          <SubmitButton pendingText={t("กำลังบันทึก...", "Saving...")} className="self-start rounded-xl bg-app-accent px-5 py-2.5 text-sm font-bold text-app-accent-text">
            {t("บันทึก", "Save")}
          </SubmitButton>
          <SuccessToast text={t("บันทึกชื่อเล่นแล้ว", "Nickname saved")} />
        </form>
        <p className="mt-3 text-xs text-app-text-sub">
          {t(
            "ชื่อจริงและรหัสนักศึกษามาจากอีเมล KMITL ของคุณ แก้ไขเองไม่ได้ — การย้ายฝ่ายต้องให้ admin ทำให้เท่านั้น",
            "Your real name and student ID come from your KMITL email and can't be edited — moving departments must be done by an admin",
          )}
        </p>

        <div className="mt-5 border-t border-app-border pt-4">
          <p className="text-sm font-bold text-app-text">Discord</p>
          <p className="mt-0.5 text-[11px] text-app-text-sub">
            {t(
              "เชื่อมบัญชี Discord เพื่อให้คำสั่งบอทกรองเฉพาะงาน/โปรเจกต์ของคุณเองได้",
              "Link your Discord account so bot commands can filter to your own tasks/projects",
            )}
          </p>
          {user.discordLink ? (
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full bg-app-success-soft px-2.5 py-1 text-[11px] font-bold text-app-success">
                {t("เชื่อมแล้ว", "Linked")}
              </span>
              <form action={unlinkDiscord}>
                <SubmitButton className="text-[11px] font-bold text-app-text-sub underline">{t("ยกเลิกการเชื่อม", "Unlink")}</SubmitButton>
              </form>
            </div>
          ) : (
            <div className="mt-2">
              <DiscordLinkButton />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
