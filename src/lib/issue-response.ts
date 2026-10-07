export const ISSUE_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "DECLINED"] as const;
export type IssueStatus = typeof ISSUE_STATUSES[number];

export function parseIssueResponse(status: string, note: string, due: string, now = new Date()) {
  if (!ISSUE_STATUSES.includes(status as IssueStatus)) return { error: "status" } as const;
  if (!note.trim() || note.length > 5000) return { error: "note" } as const;
  let expectedResolutionAt: Date | null = null;
  if (status === "IN_PROGRESS") {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(due)) return { error: "due" } as const;
    expectedResolutionAt = new Date(`${due}:00+07:00`);
    // Check the date roundtrip so Feb 30 cannot silently become March 2.
    if (!Number.isFinite(expectedResolutionAt.getTime()) ||
      new Date(expectedResolutionAt.getTime() + 7 * 3600000).toISOString().slice(0, 16) !== due ||
      expectedResolutionAt <= now) return { error: "due" } as const;
  }
  return { status: status as IssueStatus, note: note.trim(), expectedResolutionAt };
}
