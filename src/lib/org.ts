import { db } from "@/lib/db";

export const EXECUTIVE_DEPT_NAME = "ฝ่ายบริหาร";

// The executive department (ฝ่ายบริหาร) is the mandatory home of the
// president / vice-president. Created on demand (unique by name) so it
// exists before any admin-role membership is enforced.
export async function ensureExecutiveDepartment() {
  return db.department.upsert({
    where: { name: EXECUTIVE_DEPT_NAME },
    update: {},
    create: { name: EXECUTIVE_DEPT_NAME },
  });
}
