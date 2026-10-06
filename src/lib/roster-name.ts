export function normalizeRosterName(name: string): string {
  return name.normalize("NFC").trim().toLocaleLowerCase("en").replace(/\s+/gu, " ").replace(/^(นางสาว|นาย|นาง)\s*/u, "");
}

export function matchRosterName<T extends { name: string; thaiName: string }>(members: T[], name: string): T | undefined {
  const normalized = normalizeRosterName(name);
  if (!normalized) return undefined;
  const matches = members.filter(member =>
    normalizeRosterName(member.name) === normalized || normalizeRosterName(member.thaiName) === normalized);
  // Never choose the first of two ambiguous identities.
  return matches.length === 1 ? matches[0] : undefined;
}
