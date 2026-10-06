export type LabRosterEntry = {
  name: string;
  thaiName: string;
  nickname: string;
  year: "YEAR_1" | "YEAR_2" | "YEAR_3" | "YEAR_4";
  departments: string[];
  isYearHead: boolean;
  isLabHead?: boolean;
};

export function normalizeRosterName(name: string): string {
  return name.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ")
    .replace(/^(นางสาว|นาย|นาง)\s*/, "");
}

export function matchRoster(entries: LabRosterEntry[], name: string): LabRosterEntry | undefined {
  const normalized = normalizeRosterName(name);
  if (!normalized) return undefined;
  const matches = entries.filter(entry => [entry.name, entry.thaiName]
    .some(alias => normalizeRosterName(alias) === normalized));
  return matches.length === 1 ? matches[0] : undefined;
}

export function rosterAdmin(entry: LabRosterEntry): boolean {
  return entry.isYearHead || entry.departments.includes("TechOps");
}

export function rosterPendingEmail(entry: LabRosterEntry): string {
  return normalizeRosterName(entry.name).replace(/[^a-z0-9]+/g, ".") + "@roster.invalid";
}

export function unclaimedSubject(subject: string): boolean {
  return subject.startsWith("roster-pending:") || subject.startsWith("pending-");
}
