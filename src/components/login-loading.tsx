"use client";

import { useFormStatus } from "react-dom";
import { PenguinSpinner } from "./penguin-spinner";

export function LoginLoading({ label }: { label: string }) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return <div role="status" aria-live="polite" aria-busy="true" className="worky-login-loading">
    <PenguinSpinner size={144} />
    <p>{label}</p>
  </div>;
}
