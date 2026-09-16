"use client";

import { useState } from "react";
import { useT } from "./locale-context";

// Task department selection: for admins, picking "ทุกฝ่าย" collapses the
// department pills entirely (an org-wide task can't also belong to a
// department). Non-admins get my-department pills + "+ ฝ่ายอื่น" invites
// as before — no "ทุกฝ่าย" option for them.
const pillCls =
  "cursor-pointer rounded-full border border-app-border bg-app-bg px-3.5 py-1.5 text-xs font-bold text-app-text has-[:checked]:border-app-accent has-[:checked]:bg-app-accent has-[:checked]:text-app-accent-text";
const invitePillCls =
  "cursor-pointer rounded-full border border-dashed border-app-border bg-app-surface-2 px-3.5 py-1.5 text-xs font-bold text-app-text-sub has-[:checked]:border-app-accent has-[:checked]:bg-app-accent-soft has-[:checked]:text-app-accent";

export function TaskDepartmentPicker({
  isAdmin,
  myDepartments,
  otherDepartments,
}: {
  isAdmin: boolean;
  myDepartments: { id: string; name: string }[];
  otherDepartments: { id: string; name: string }[];
}) {
  const t = useT();
  const [all, setAll] = useState(false);

  return (
    <>
      {isAdmin && (
        <fieldset className="flex flex-wrap gap-2">
          <label className={pillCls}>
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => setAll(e.target.checked)}
              className="sr-only"
            />
            {t("ทุกฝ่าย", "All departments")}
          </label>
        </fieldset>
      )}

      {isAdmin && all ? (
        <input type="hidden" name="departmentIds" value="all" />
      ) : (
        <>
          <fieldset className="flex flex-wrap gap-2">
            {myDepartments.map((d) => (
              <label key={d.id} className={pillCls}>
                <input type="checkbox" name="departmentIds" value={d.id} className="sr-only" />
                {d.name}
              </label>
            ))}
          </fieldset>

          {!isAdmin && otherDepartments.length > 0 && (
            <>
              <p className="mt-1 text-xs font-bold text-app-text-sub">
                {t("+ ฝ่ายอื่น (ต้องให้หัวหน้า/รองหัวหน้าฝ่ายนั้นกดรับงาน)", "+ Other departments (needs that department's head/deputy to accept)")}
              </p>
              <fieldset className="flex flex-wrap gap-2">
                {otherDepartments.map((d) => (
                  <label key={d.id} className={invitePillCls}>
                    <input type="checkbox" name="departmentIds" value={d.id} className="sr-only" />
                    {d.name}
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </>
      )}
    </>
  );
}
