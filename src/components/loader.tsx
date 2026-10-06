"use client";

import Image from "next/image";
import { useT } from "./locale-context";

// Spinning duck loader — เป็ดหมุน ๆ ตอนโหลด (duck-spin + waddle combo)
export function Loader({ label }: { label?: string }) {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-2 py-10">
      <div className="pengu-loading-orbit">
        <Image
          src="/brand/pengu-loading.png"
          alt=""
          width={144}
          height={144}
          unoptimized
          className="h-36 w-36 object-contain"
        />
      </div>
      <p className="text-sm font-bold text-app-text-sub">{label ?? t("กำลังโหลด...", "Loading...")}</p>
    </div>
  );
}
