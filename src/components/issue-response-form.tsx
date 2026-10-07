"use client";

import { useState } from "react";
import { updateHelpRequestStatus } from "@/app/(app)/requests/actions";
import { SubmitButton } from "./submit-button";
import { useT } from "./locale-context";

export function IssueResponseForm({ id, version, currentStatus, due }: { id: string; version: string; currentStatus: string; due: string }) {
  const t = useT();
  const [status, setStatus] = useState(currentStatus === "OPEN" ? "IN_PROGRESS" : currentStatus);
  return (
    <form action={updateHelpRequestStatus} className="mt-4 grid gap-4 rounded-2xl border border-app-border bg-app-surface-2 p-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <label className="grid gap-2 text-sm font-bold text-app-text">
        {t("การตอบรับ", "Response")}
        <select name="status" value={status} onChange={event => setStatus(event.target.value)} className="rounded-xl border border-app-border bg-app-surface px-3 py-2">
          <option value="IN_PROGRESS">{t("รับเรื่อง / กำลังแก้ไข", "Accept / in progress")}</option>
          <option value="RESOLVED">{t("แก้ไขเสร็จแล้ว", "Resolved")}</option>
          <option value="DECLINED">{t("ไม่รับเรื่อง", "Decline")}</option>
          {currentStatus !== "OPEN" && <option value="OPEN">{t("เปิดเรื่องใหม่", "Reopen")}</option>}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-bold text-app-text">
        {status === "DECLINED" ? t("เหตุผลที่ไม่รับ *", "Reason for declining *") : status === "RESOLVED" ? t("แก้ไขอย่างไร *", "Resolution *") : t("แนวทางแก้ไข / ความคืบหน้า *", "Plan / progress *")}
        <textarea name="note" required maxLength={5000} rows={4} className="rounded-xl border border-app-border bg-app-surface px-3 py-2 font-normal" />
      </label>
      {status === "IN_PROGRESS" && <label className="grid gap-2 text-sm font-bold text-app-text">
        {t("คาดว่าจะเสร็จเมื่อไหร่ *", "Expected completion *")}
        <input name="expectedResolutionAt" type="datetime-local" defaultValue={due} required className="min-w-0 w-full rounded-xl border border-app-border bg-app-surface px-3 py-2" />
        <span className="text-xs font-normal text-app-text-sub">{t("เวลาไทย (UTC+7)", "Bangkok time (UTC+7)")}</span>
      </label>}
      <SubmitButton pendingText={t("กำลังบันทึก…", "Saving…")} className="justify-self-start rounded-xl bg-app-accent px-5 py-3 text-sm font-bold text-app-accent-text">{t("บันทึกการตอบรับ", "Save response")}</SubmitButton>
    </form>
  );
}
