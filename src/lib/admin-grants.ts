import { db } from "@/lib/db";

// Leadership comes from the imported roster, never a user's chosen department.
export async function isYearHeadUser(userId: string): Promise<boolean> {
  const member = await db.labRosterMember.findUnique({ where: { userId }, select: { isYearHead: true } });
  return member?.isYearHead === true;
}
