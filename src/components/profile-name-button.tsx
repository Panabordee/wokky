"use client";

import { useState } from "react";
import Image from "next/image";
import { avatarSrc } from "@/lib/avatar-src";
import { Icon } from "@/components/icon";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useT } from "./locale-context";

// Tapping a commenter's (nick)name shows their real identity — someone's
// displayed name is often just a nickname, so teammates/admins may need
// to see who it actually is (real name + student id) at a glance.
export function ProfileNameButton({
  displayedName,
  name,
  nickname,
  studentId,
  avatarUrl,
  userId,
}: {
  displayedName: string;
  name: string;
  nickname: string | null;
  studentId: string | null;
  avatarUrl: string | null;
  userId: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  useBodyScrollLock(open);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-bold text-app-text underline decoration-dotted underline-offset-2">
        {displayedName}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-xs rounded-[22px] bg-app-surface p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-app-text">{t("โปรไฟล์ผู้ใช้", "User profile")}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("ปิด", "Close")} className="text-app-text-sub">
                <Icon name="close" size={22} />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-full bg-app-surface-2">
                <Image
                  src={avatarSrc(userId, avatarUrl)}
                  alt=""
                  width={56}
                  height={56}
                  unoptimized={!!avatarUrl}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-app-text">{name}</p>
                {nickname && <p className="truncate text-xs text-app-text-sub">{t("ชื่อเล่น", "Nickname")}: {nickname}</p>}
              </div>
            </div>

            <p className="mt-3 text-xs text-app-text-sub">
              {t("รหัสนักศึกษา", "Student ID")}: <span className="font-bold text-app-text">{studentId ?? "-"}</span>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
