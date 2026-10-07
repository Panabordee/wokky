"use client";
import { changeAdminView } from "@/app/(app)/actions";
import { useT } from "./locale-context";
import { SubmitButton } from "./submit-button";

export function AdminViewToggle({ viewAsUser }: { viewAsUser: boolean }) {
  const t = useT();
  return <form action={changeAdminView} className="flex flex-wrap items-center gap-1 rounded-xl border border-app-border bg-app-surface p-1" aria-label={t("มุมมองการทำงาน", "Workspace view")}>
    <span className="px-2 text-xs font-semibold text-app-text-sub">{t("มุมมอง", "View as")}</span>
    {(["admin", "user"] as const).map(mode => <SubmitButton key={mode} name="mode" value={mode} ariaPressed={viewAsUser === (mode === "user")} disabled={viewAsUser === (mode === "user")} pendingText={t("กำลังเปลี่ยน…", "Switching…")} className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${viewAsUser === (mode === "user") ? "bg-app-accent text-app-accent-text" : "cursor-pointer text-app-text-sub hover:bg-app-accent-soft hover:text-app-accent"}`}>
      {mode === "admin" ? t("ผู้ดูแล", "Admin") : t("สมาชิก", "User")}
    </SubmitButton>)}
  </form>;
}
