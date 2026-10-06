import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type YearLevel } from "@prisma/client";
import { matchRosterName, normalizeRosterName } from "../src/lib/roster-name";

config({ path: ".env.local", quiet: true });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
type Member = { name: string; thaiName: string; nickname: string; year: YearLevel; departments: string[]; isYearHead: boolean; isLabHead: boolean };
const members: Member[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
const years = new Set(["YEAR_1", "YEAR_2", "YEAR_3", "YEAR_4"]);
const departments = new Set(["TechOps", "Facility", "Finance", "Academic", "Public Relations", "Catering", "Summer"]);
const aliases = new Set<string>();
for (const member of members) {
  if (!member.name || !member.thaiName || !member.nickname || !years.has(member.year) || member.departments.some(name => !departments.has(name))) throw new Error("Invalid roster record");
  for (const name of [member.name, member.thaiName]) {
    const normalized = normalizeRosterName(name);
    if (aliases.has(normalized)) throw new Error("Ambiguous roster name");
    aliases.add(normalized);
  }
}
const presidents = (process.env.PRESIDENT_EMAIL ?? "").split(",").map(email => email.trim().toLowerCase());

async function main() {
  await db.$transaction(async tx => {
    const users = await tx.user.findMany();
    for (const member of members) {
      const matchingUsers = users.filter(user => matchRosterName([member], user.name));
      if (matchingUsers.length > 1) throw new Error("Multiple existing users match one roster member");
      const user = matchingUsers[0];
      const admin = member.isYearHead || member.departments.includes("TechOps");
      const role = admin ? "VICE_PRESIDENT" : "MEMBER";
      const id = "lab-" + createHash("sha256").update(normalizeRosterName(member.name)).digest("hex").slice(0, 24);
      const previous = await tx.labRosterMember.findUnique({ where: { id } });
      if (previous?.userId && user && previous.userId !== user.id) throw new Error("Existing roster link conflicts");
      await tx.labRosterMember.upsert({ where: { id }, update: {
        thaiName: member.thaiName, nickname: member.nickname, yearLevel: member.year,
        departmentNames: member.departments, isYearHead: member.isYearHead, isLabHead: member.isLabHead,
        orgRole: role, ...(user ? { userId: user.id } : {}),
      }, create: {
        id, name: member.name, thaiName: member.thaiName, nickname: member.nickname,
        yearLevel: member.year, departmentNames: member.departments,
        isYearHead: member.isYearHead, isLabHead: member.isLabHead,
        orgRole: role, userId: user?.id,
      } });
      if (user && !user.deletedAt) {
        await tx.user.update({ where: { id: user.id }, data: {
          yearLevel: member.year, nickname: user.nickname ?? member.nickname,
          orgRole: presidents.includes(user.email.toLowerCase()) ? "PRESIDENT" : role,
        } });
        for (const [index, name] of member.departments.entries()) {
          const department = await tx.department.upsert({ where: { name }, update: {}, create: { name } });
          await tx.userDepartment.upsert({ where: { userId_departmentId: { userId: user.id, departmentId: department.id } },
            update: { isPrimary: index === 0 }, create: { userId: user.id, departmentId: department.id, isPrimary: index === 0 } });
        }
      }
    }
  }, { timeout: 30000 });
  const counts = await db.labRosterMember.groupBy({ by: ["yearLevel"], _count: true });
  console.log(JSON.stringify({ roster: members.length, admins: members.filter(member => member.isYearHead || member.departments.includes("TechOps")).length, years: counts }));
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
