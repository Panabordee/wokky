"use client";
import { useEffect, useState } from "react";
import { useT } from "@/components/locale-context";
import { PenguinSpinner } from "@/components/penguin-spinner";

export default function Loading() {
  const t = useT();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return <div role="status" className="worky-loading-state">
    <PenguinSpinner size={100} />
    <span>{t("กำลังโหลด", "Loading")}</span>
    <span className="worky-loading-dots" aria-hidden="true"><i /><i /><i /></span>
  </div>;
}
