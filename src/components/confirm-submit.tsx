"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useT } from "./locale-context";

// Beautiful in-app delete confirmation — a centered danger-styled card
// (app design language, dark surface + soft danger icon), NOT the ugly
// native browser dialog. Trigger button stays in the form; the modal's
// ยืนยันลบ button submits the enclosing server-action form via
// requestSubmit().
export function ConfirmSubmit({
  children,
  className,
  ariaLabel,
  title,
  message,
  confirmLabel,
  cancelLabel,
  icon = "delete",
  tone = "danger",
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: string;
  tone?: "danger" | "accent";
}) {
  const t = useT();
  const toneIconBg = tone === "danger" ? "bg-app-danger-soft" : "bg-app-accent-soft";
  const toneIconText = tone === "danger" ? "text-app-danger" : "text-app-accent";
  const toneConfirmBg = tone === "danger" ? "bg-app-danger" : "bg-app-accent";
  const toneConfirmText = tone === "danger" ? "text-app-danger-text" : "text-app-accent-text";
  const resolvedTitle = title ?? t("ลบรายการนี้?", "Delete this item?");
  const resolvedMessage = message ?? t("การลบนี้กู้คืนไม่ได้ — แน่ใจหรือไม่?", "This can't be undone — are you sure?");
  const resolvedConfirmLabel = confirmLabel ?? t("ลบเลย", "Delete");
  const resolvedCancelLabel = cancelLabel ?? t("ยกเลิก", "Cancel");
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const { pending } = useFormStatus();
  useBodyScrollLock(open);

  useEffect(() => {
    if (triggerRef.current) {
      formRef.current = triggerRef.current.closest("form");
    }
  }, []);

  const submit = () => {
    formRef.current?.requestSubmit();
    setOpen(false);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        disabled={pending}
        className={`${className ?? ""} ${pending ? "opacity-50" : ""}`}
        onClick={() => setOpen(true)}
      >
        {pending ? <span className="ic animate-spin" style={{ fontSize: 16 }}>progress_activity</span> : children}
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 animate-[fade-in_0.15s_ease] bg-black/50"
          />
          {/* Mobile: bottom sheet — Desktop: centered card */}
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <div className="w-full max-w-sm animate-[sheet-up_0.2s_ease] rounded-t-[22px] bg-app-surface p-5 [padding-bottom:calc(env(safe-area-inset-bottom,0px)+20px)] sm:animate-[fade-in_0.2s_ease] sm:rounded-[22px] sm:pb-5 sm:shadow-2xl">
              <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-app-border sm:hidden" />
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div className={`flex h-12 w-12 items-center justify-center rounded-full ${toneIconBg} ${toneIconText}`}>
                  <span className="ic" style={{ fontSize: 24 }}>
                    {icon}
                  </span>
                </div>
                <p className="text-[15px] font-extrabold text-app-text">{resolvedTitle}</p>
                <p className="text-[13px] leading-snug text-app-text-sub">{resolvedMessage}</p>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-11 flex-1 rounded-full bg-app-surface-2 text-sm font-bold text-app-text"
                >
                  {resolvedCancelLabel}
                </button>
                <button
                  type="button"
                  onClick={submit}
                  className={`h-11 flex-1 rounded-full ${toneConfirmBg} ${toneConfirmText} text-sm font-bold`}
                >
                  {resolvedConfirmLabel}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
