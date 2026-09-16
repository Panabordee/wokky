import type { YearLevel } from "@prisma/client";
import { db } from "@/lib/db";

// Template for src/lib/lab-roster.ts — copy this file to lab-roster.ts
// (gitignored, never committed) and fill in your own roster. A user's
// department(s)/year/admin status are looked up here by their
// authentik-provided full name (the OIDC `name` claim) at first sign-in.
// An admin can still freely change any of this afterward from /admin —
// this table only decides what a brand-new account starts as.
//
// Matching is by exact English name (case-insensitive, trimmed) since
// that's the format authentik's `name` claim sends.
export type RosterEntry = {
  name: string; // English name, matches the OIDC `name` claim
  thaiName: string;
  nickname: string;
  year: YearLevel;
  departments: string[]; // must match Department.name exactly (see ensureDepartments)
  isYearHead: boolean;
};

export const DEPARTMENT_NAMES = ["TechOps", "Facility", "Finance", "Academic", "Public Relations", "Catering"] as const;

export const ROSTER: RosterEntry[] = [
  { name: "Example Person", thaiName: "ตัวอย่าง บุคคล", nickname: "Example", year: "YEAR_1", departments: [], isYearHead: false },
  { name: "Another Example", thaiName: "อีกคน ตัวอย่าง", nickname: "Another", year: "YEAR_2", departments: ["TechOps", "Academic"], isYearHead: true },
];

function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

const BY_NAME = new Map(ROSTER.map((r) => [normalize(r.name), r]));

export function findRosterEntry(name: string): RosterEntry | undefined {
  return BY_NAME.get(normalize(name));
}

export function isYearHeadName(name: string): boolean {
  return findRosterEntry(name)?.isYearHead ?? false;
}

// Idempotently makes sure the 6 canonical departments exist — a fresh or
// reset DB (destructive migrations drop/recreate it entirely in this lab
// variant) otherwise has zero Department rows, and nothing else creates
// them, so every new sign-in's roster department lookup in src/auth.ts
// silently comes back empty. Cheap enough to call on every sign-in rather
// than needing a separate seed step.
export async function ensureDepartments(): Promise<void> {
  await Promise.all(
    DEPARTMENT_NAMES.map((name) =>
      db.department.upsert({ where: { name }, update: {}, create: { name } }),
    ),
  );
}
