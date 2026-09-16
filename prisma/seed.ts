import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

config({ path: ".env.local" });

// Org-specific defaults live here, separate from core logic, so a fork of
// this repo can swap them out without touching schema.prisma or app code
// (see camp-management-full-spec.md section 3, Open Source Strategy).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

// Lab variant departments (see LAB_PLAN.md + src/lib/lab-roster.ts) —
// membership is assigned automatically from the roster at first sign-in,
// not via self-registration, so these just need to exist.
const DEFAULT_DEPARTMENTS = [
  { name: "TechOps" },
  { name: "Facility" },
  { name: "Finance" },
  { name: "Academic" },
  { name: "Public Relations" },
  { name: "Catering" },
];

async function main() {
  for (const dept of DEFAULT_DEPARTMENTS) {
    await db.department.upsert({
      where: { name: dept.name },
      update: {},
      create: { ...dept },
    });
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
