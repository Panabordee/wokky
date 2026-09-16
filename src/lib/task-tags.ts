// Issue reports reuse the TaskComment table — tagged with this prefix so
// the task page can split them into their own "แจ้งปัญหา" section instead
// of adding a whole parallel model for it. Kept out of tasks/actions.ts
// because a "use server" file may only export async functions, not plain
// constants.
export const ISSUE_TAG = "🚩 [ปัญหา] ";
