import { PageHeadingArt } from "@/components/page-heading-art";
import Image from "next/image";
import { avatarSrc } from "@/lib/avatar-src";
import { Icon } from "@/components/icon";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { updateNickname, clearAvatar, unlinkDiscord, changeMyDepartments, chooseAvatarPreset } from "./actions";
import { AVATAR_PRESETS, type AvatarPreset } from "@/lib/avatar-presets";
import { AvatarCrop } from "@/components/avatar-crop";
import { DiscordLinkButton } from "@/components/discord-link-button";
import { SubmitButton } from "@/components/submit-button";
import { SuccessToast } from "@/components/success-toast";
import { getT } from "@/lib/i18n";

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t } = await getT();
  const { error, departmentsSaved, avatarSaved } = await searchParams;
  const errorMessage =
    error === "filetype"
      ? t("รองรับเฉพาะ JPG / PNG / WebP", "Only JPG / PNG / WebP are supported")
      : error === "filesize"
        ? t("ไฟล์ใหญ่เกิน 5MB", "File exceeds 5MB")
        : error === "department" ? t("เลือกอย่างน้อยหนึ่งฝ่ายที่มีอยู่", "Choose at least one available department")
        : error === "avatar" ? t("เลือกรูปจากรายการ", "Choose an avatar from the gallery") : null;

  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    include: { departments: { include: { department: true } }, discordLink: true },
  });
  const departments = await db.department.findMany({ orderBy: { name: "asc" } });
  const avatarChoice = (preset: AvatarPreset) => <label key={preset.id} className="worky-avatar-choice flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-app-border bg-app-surface-2 p-3 has-[:checked]:border-app-accent has-[:checked]:bg-app-accent-soft">
    <input type="radio" name="avatarPreset" value={preset.id} defaultChecked={user.avatarUrl === `preset:${preset.id}` || (!user.avatarUrl && preset.id === "cheeky")} required className="sr-only" />
    <Image src={preset.src} alt="" width={88} height={88} className="h-20 w-20 object-contain" />
    <span className="text-xs font-bold text-app-text">{t(preset.th, preset.en)}</span>
  </label>;

  return (
    <div className="app-page">
      <div className="mx-auto max-w-3xl rounded-[22px] border border-app-border bg-app-surface p-5 shadow-sm lg:p-6">
        <h1 className="text-lg font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="profile" />{t("แก้ไขข้อมูลของฉัน", "Edit my info")}</h1>
        {errorMessage && (
          <p className="mt-3 rounded-xl bg-app-danger-soft px-3.5 py-2.5 text-xs font-bold text-app-danger ring-1 ring-app-danger">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex items-center gap-3.5">
          <Image
            src={avatarSrc(user.id, user.avatarUrl)}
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
              {t("ใช้รูปแพนกวิ้นแทน", "Use the penguin avatar")}
            </SubmitButton>
          </form>
        )}

        <form key={user.avatarUrl ?? "default-avatar"} action={chooseAvatarPreset} className="mt-5 rounded-2xl border border-app-border p-4">
          <fieldset><legend className="text-sm font-bold text-app-text">{t("เลือกแพนกวิ้นของคุณ", "Choose your penguin")}</legend>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{AVATAR_PRESETS.filter(preset => preset.group === "classic").map(avatarChoice)}</div>
            <details className="mt-4" open={user.avatarUrl?.startsWith("preset:v2-") || undefined}>
              <summary className="cursor-pointer rounded-xl border border-app-border bg-app-surface-2 px-4 py-3 text-sm font-bold text-app-text">{t("แพนกวิ้น V2", "Penguins V2")} <span className="text-app-text-sub">· 22</span></summary>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{AVATAR_PRESETS.filter(preset => preset.group === "v2").map(avatarChoice)}</div>
            </details>
          </fieldset>
          <SubmitButton pendingText={t("กำลังบันทึก…", "Saving…")} className="mt-4 rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">{t("ใช้รูปนี้", "Use this avatar")}</SubmitButton>
          {avatarSaved === "1" && <p role="status" className="mt-2 text-sm text-app-success">{t("เปลี่ยนรูปแล้ว", "Avatar updated")}</p>}
        </form>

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
        <form action={changeMyDepartments} className="mt-6 rounded-2xl border border-app-border p-4">
          <fieldset><legend className="text-sm font-bold text-app-text">{t("ฝ่ายของฉัน", "My departments")}</legend>
            <div className="mt-3 flex flex-wrap gap-2">{departments.map(department => <label key={department.id} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-app-border bg-app-surface-2 px-3 py-2.5 text-sm text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent-soft">
              <input name="departmentIds" type="checkbox" value={department.id} defaultChecked={user.departments.some(member => member.departmentId === department.id)} className="accent-app-accent" />{department.name}
            </label>)}</div>
          </fieldset>
          <SubmitButton pendingText={t("กำลังบันทึก…", "Saving…")} className="mt-4 rounded-xl bg-app-accent px-4 py-2.5 text-sm font-bold text-app-accent-text">{t("บันทึกฝ่าย", "Save departments")}</SubmitButton>
          {departmentsSaved === "1" && <p role="status" className="mt-2 text-sm text-app-success">{t("เปลี่ยนฝ่ายแล้ว", "Departments updated")}</p>}
        </form>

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
