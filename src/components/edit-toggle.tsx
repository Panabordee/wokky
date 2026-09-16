"use client";

import { Icon } from "@/components/icon";
import { useT } from "./locale-context";

// The clickable <summary> for a <details>-based inline edit form — styled
// as a small pill button (was plain underline-less text) so every "แก้ไข"
// trigger in the app looks the same: <details><EditSummary />...</details>
export function EditSummary({ label }: { label?: string }) {
  const t = useT();
  const resolvedLabel = label ?? t("แก้ไข", "Edit");
  return (
    <summary className="inline-flex w-fit cursor-pointer select-none list-none items-center gap-1.5 rounded-full bg-app-accent-soft px-3 py-1.5 text-[11px] font-bold text-app-accent [&::-webkit-details-marker]:hidden">
      <Icon name="edit" size={13} />
      {resolvedLabel}
      <Icon name="expand_more" size={13} className="chev" />
    </summary>
  );
}
