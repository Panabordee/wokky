"use client";

import { useState, useTransition } from "react";
import { generateDiscordLinkCode } from "@/app/(app)/profile/actions";
import { useT } from "./locale-context";

export function DiscordLinkButton() {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [code, setCode] = useState<string | null>(null);

  return (
    <div className="rounded-xl bg-app-surface-2 p-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setCode((await generateDiscordLinkCode()).code))}
        className="rounded-lg bg-app-accent-soft px-3 py-1.5 text-[11px] font-bold text-app-accent disabled:opacity-50"
      >
        {pending ? t("กำลังสร้างรหัส...", "Generating code...") : t("สร้างรหัสเชื่อม Discord", "Generate Discord link code")}
      </button>
      {code && (
        <div className="mt-2">
          <p className="text-[11px] text-app-text-sub">{t("พิมพ์คำสั่งนี้ใน Discord ภายใน 10 นาที:", "Type this in Discord within 10 minutes:")}</p>
          <code className="mt-1 block w-fit rounded-lg bg-app-bg px-2.5 py-1.5 text-sm font-bold text-app-accent">/link code:{code}</code>
        </div>
      )}
    </div>
  );
}
