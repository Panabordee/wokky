"use client";

import { useFormStatus } from "react-dom";
import { useT } from "./locale-context";
import { PenguinSpinner } from "./penguin-spinner";

// Drop-in replacement for <button type="submit">: shows a spinner + label
// swap while the enclosing form's server action is running, so a slow
// action (network, DB write) doesn't look like a dead click.
export function SubmitButton({
  children,
  pendingText,
  className,
  disabled,
  name,
  value,
  ariaLabel,
  penguinPending = false,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  disabled?: boolean;
  name?: string;
  value?: string;
  ariaLabel?: string;
  penguinPending?: boolean;
}) {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <button type="submit" name={name} value={value} aria-label={ariaLabel} aria-busy={pending || undefined} disabled={disabled || pending} className={className}>
      {pending ? (
        <span className="inline-flex items-center justify-center gap-1.5">
          {penguinPending ? <PenguinSpinner size={32} /> : <span className="h-3.5 w-3.5 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70" />}
          {pendingText ?? t("กำลังบันทึก...", "Saving...")}
        </span>
      ) : (
        children
      )}
    </button>
  );
}
