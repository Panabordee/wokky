// Display name for a user row anywhere in the app. Soft-deleted accounts
// render as "ผู้ใช้ที่ถูกลบ (รหัส)" so past comments/records stay
// meaningful without leaking the (removed) personal name.
export function displayName(user: {
  name: string;
  nickname?: string | null;
  deletedAt?: Date | null;
  studentId?: string | null;
}): string {
  if (user.deletedAt) {
    return user.studentId ? `ผู้ใช้ที่ถูกลบ (${user.studentId})` : "ผู้ใช้ที่ถูกลบ";
  }
  return user.nickname || user.name;
}
