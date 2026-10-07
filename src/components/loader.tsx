"use client";

import { PenguinSpinner } from "./penguin-spinner";
import { useT } from "./locale-context";

export function Loader({ label }: { label?: string }) {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-2 py-10">
      <PenguinSpinner size={180} />
      <p className="text-sm font-bold text-app-text-sub">{label ?? t("กำลังโหลด...", "Loading...")}</p>
    </div>
  );
}
