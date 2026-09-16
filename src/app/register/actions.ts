"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { EXECUTIVE_DEPT_NAME } from "@/lib/org";

export async function registerDepartment(formData: FormData) {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.departmentIds.length > 0) redirect("/"); // already registered

  const departmentId = String(formData.get("departmentId") ?? "");
  if (!departmentId) redirect("/register?error=missing");

  let errorCode: string | null = null;
  try {
    // Serializable isolation so a true race (two people submitting for the
    // last open slot at the same instant) makes Postgres abort one
    // transaction with a serialization error, rather than both succeeding
    // and silently exceeding capacityMax.
    await db.$transaction(
      async (tx) => {
        const dept = await tx.department.findUniqueOrThrow({ where: { id: departmentId } });
        // Server-side guard against a crafted request bypassing the
        // register page's own filtered list — ฝ่ายบริหาร is never
        // self-joinable.
        if (dept.name === EXECUTIVE_DEPT_NAME) {
          throw new Error("EXECUTIVE_DEPT");
        }
        if (dept.capacityMax !== null) {
          const count = await tx.userDepartment.count({ where: { departmentId } });
          if (count >= dept.capacityMax) {
            throw new Error("DEPARTMENT_FULL");
          }
        }
        await tx.userDepartment.create({
          data: { userId: session.user.id, departmentId, isPrimary: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (err) {
    // Serialization failures from concurrent submissions land here too —
    // safest to ask the user to retry rather than assume which side "won".
    if (err instanceof Error && err.message === "DEPARTMENT_FULL") errorCode = "full";
    else if (err instanceof Error && err.message === "EXECUTIVE_DEPT") errorCode = "forbidden";
    else errorCode = "race";
  }

  if (errorCode) redirect(`/register?error=${errorCode}`);
  redirect("/");
}
