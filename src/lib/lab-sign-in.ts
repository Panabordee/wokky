import { db } from "@/lib/db";
import { matchRosterName } from "@/lib/roster-name";
import { isSavedAvatar, randomDefaultAvatar } from "./default-avatar";

type Identity = { email: string; sub: string; name: string; picture?: string };

export async function signInLabMember(identity: Identity, president: boolean): Promise<boolean> {
  const deny = (reason: string): false => {
    console.warn("LAB_SIGN_IN_DENIED", reason);
    return false;
  };
  if (!identity.email || !identity.sub) return deny("missing_identity_claims");
  return db.$transaction(async tx => {
    const bySubject = await tx.user.findUnique({ where: { googleSub: identity.sub } });
    const byEmail = await tx.user.findUnique({ where: { email: identity.email } });
    if (bySubject && byEmail && bySubject.id !== byEmail.id) return deny("identity_conflict");
    let user = bySubject ?? byEmail;
    if (user?.deletedAt) return deny("deleted_account");
    // Existing linked accounts are identified by subject, never by their name.
    // An admin's pre-created account can be claimed only while still pending.
    if (!bySubject && user && !user.googleSub.startsWith("pending-") && !user.googleSub.startsWith("pending:")) return deny("subject_changed");
    const roster = user
      ? await tx.labRosterMember.findUnique({ where: { userId: user.id } })
      : null;
    const member = roster ?? (!bySubject ? matchRosterName(await tx.labRosterMember.findMany(), identity.name) : undefined);
    if (member?.userId && member.userId !== user?.id) return deny("roster_already_linked");
    if (!user && !member && !president) return deny("not_in_roster");

    const studentId = /^\d+$/.test(identity.email.split("@")[0]) ? identity.email.split("@")[0] : null;
    if (user) {
      user = await tx.user.update({ where: { id: user.id }, data: {
        email: identity.email, googleSub: identity.sub,
        name: member?.name ?? identity.name,
        studentId: user.studentId ?? studentId,
        ...(president ? { orgRole: "PRESIDENT" } : {}),
      } });
      if (!isSavedAvatar(user.avatarUrl)) {
        // A concurrent manual choice wins over the initial random default.
        await tx.user.updateMany({ where: { id: user.id, avatarUrl: user.avatarUrl ?? null }, data: { avatarUrl: randomDefaultAvatar() } });
      }
    } else {
      user = await tx.user.create({ data: {
        email: identity.email, googleSub: identity.sub,
        name: member?.name ?? identity.name, nickname: member?.nickname,
        avatarUrl: randomDefaultAvatar(), studentId,
        yearLevel: member?.yearLevel,
        orgRole: president ? "PRESIDENT" : member!.orgRole,
      } });
    }
    if (member && !member.userId) {
      // Conditional claim prevents simultaneous first logins from sharing a row.
      const claimed = await tx.labRosterMember.updateMany({ where: { id: member.id, userId: null }, data: { userId: user.id } });
      if (claimed.count !== 1) throw new Error("Roster identity already linked");
      await tx.user.update({ where: { id: user.id }, data: {
        yearLevel: member.yearLevel, nickname: user.nickname ?? member.nickname,
        orgRole: president ? "PRESIDENT" : member.orgRole,
      } });
      for (const [index, name] of member.departmentNames.entries()) {
        const department = await tx.department.upsert({ where: { name }, update: {}, create: { name } });
        await tx.userDepartment.upsert({
          where: { userId_departmentId: { userId: user.id, departmentId: department.id } },
          update: {}, create: { userId: user.id, departmentId: department.id, isPrimary: index === 0 },
        });
      }
    }
    return true;
  });
}
