"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icon";
import { useT } from "./locale-context";

// Drop this inside any <form action={serverAction}> that doesn't already
// redirect or otherwise change what's visible on success (e.g. a rename
// that keeps you on the same page) — it has no wiring to do because
// useFormStatus already tells it when the enclosing form's action starts
// and finishes. A pending→not-pending transition while still mounted
// means the action completed without navigating away, so that's the
// signal to flash "done". If the action DOES redirect elsewhere, this
// component just unmounts with the old page — no double-feedback.
export function SuccessToast({ text }: { text?: string }) {
  const t = useT();
  const resolvedText = text ?? t("บันทึกแล้ว", "Saved");
  const { pending } = useFormStatus();
  const wasPending = useRef(pending);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const was = wasPending.current;
    wasPending.current = pending;
    if (was && !pending) {
      setShow(true);
      const t = setTimeout(() => setShow(false), 2200);
      return () => clearTimeout(t);
    }
  }, [pending]);

  if (!show) return null;
  return (
    <div className="fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
      <div className="animate-[fade-in_0.15s_ease] flex items-center gap-1.5 rounded-full bg-app-success px-4 py-2 text-sm font-bold text-app-success-text shadow-lg">
        <Icon name="check_circle" size={18} />
        {resolvedText}
      </div>
    </div>
  );
}
