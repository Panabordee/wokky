"use client";

import Image from "next/image";
import { useT } from "./locale-context";

// Spinning duck loader — เป็ดหมุน ๆ ตอนโหลด (duck-spin + waddle combo)
export function Loader({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-2 py-10">
      <div className="duck-spin" style={{ transformOrigin: "50% 60%" }}>
        <Image
          src="/duck.jpg"
          alt={t("เป็ดกำลังหมุน", "Spinning duck")}
          width={72}
          height={72}
          unoptimized
          className="rounded-2xl"
        />
      </div>
      <p className="text-sm font-bold text-app-text-sub">{label ?? t("กำลังโหลด...", "Loading...")}</p>
    </div>
  );
}
