"use client";

import { useState } from "react";
import { useT } from "./locale-context";

// Scope picker matching the mockup's segmented-tab pattern
// (rounded-full bg-surface-2 container, active = raised surface pill),
// with the multi-department selector appearing only for the "ฝ่าย" scope,
// using the app's established pill-toggle pattern for departments.
const pillCls =
  "cursor-pointer rounded-full border border-app-border bg-app-bg px-3.5 py-1.5 text-xs font-bold text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent has-[:checked]:text-app-accent-text";

export function MeetingScopePicker({
  isAdmin,
  departments,
}: {
  isAdmin: boolean;
  departments: { id: string; name: string }[];
}) {
  const t = useT();
  const [scope, setScope] = useState(isAdmin ? "ALL" : "DEPARTMENT");

  const segments: { value: string; label: string }[] = [
    ...(isAdmin ? [{ value: "ALL", label: t("ทุกฝ่าย", "All departments") }] : []),
    ...(isAdmin ? [{ value: "HEADS", label: t("หัวหน้า + รอง", "Heads + deputies") }] : []),
    { value: "DEPARTMENT", label: t("ฝ่าย", "Department") },
  ];

  return (
    <>
      <div className="flex rounded-full bg-app-surface-2 p-0.5">
        {segments.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => setScope(s.value)}
            className={`flex-1 rounded-full px-3 py-2 text-xs font-bold ${
              scope === s.value ? "bg-app-surface text-app-text" : "text-app-text-sub"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {scope === "DEPARTMENT" && (
        <fieldset className="flex flex-wrap gap-2">
          {departments.map((d) => (
            <label key={d.id} className={pillCls}>
              <input type="checkbox" name="departmentIds" value={d.id} className="sr-only" />
              {d.name}
            </label>
          ))}
        </fieldset>
      )}
      <input type="hidden" name="scope" value={scope} />
    </>
  );
}
