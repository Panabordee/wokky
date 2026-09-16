"use client";

import { useFormStatus } from "react-dom";

// iOS-style switch rendered as a form submit button — no extra JS to wire
// up, the surrounding <form action={serverAction}> does the actual
// toggling. Dims + spins briefly while the action is in flight so a slow
// request doesn't look like the tap didn't register.
export function ToggleSwitch({ checked, label }: { checked: boolean; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      role="switch"
      aria-checked={checked}
      disabled={pending}
      className={`flex items-center gap-2 text-xs font-bold text-app-text ${pending ? "opacity-60" : ""}`}
    >
      <span className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors ${checked ? "bg-app-accent" : "bg-app-surface-2"}`}>
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
      {label}
    </button>
  );
}
