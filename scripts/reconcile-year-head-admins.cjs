const { config } = require('dotenv');
const { Client } = require('pg');
config({ path: '.env.local', quiet: true });

// One-time policy transition. Later admin grants must not be reset on releases.
(async () => {
  const locked = (process.env.PRESIDENT_EMAIL || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!locked.length) throw new Error('Configure the protected admin before applying this policy');
  const c = new Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
  try {
    await c.query('BEGIN');
    const keep = await c.query('SELECT id FROM "User" WHERE lower(email)=ANY($1) AND "deletedAt" IS NULL', [locked]);
    if (keep.rowCount !== locked.length) throw new Error('Protected admin account missing');
    const roster = await c.query('UPDATE "LabRosterMember" SET "orgRole"=CASE WHEN "isYearHead" THEN \'PRESIDENT\'::"OrgRole" ELSE \'MEMBER\'::"OrgRole" END');
    const users = await c.query(`UPDATE "User" u SET "orgRole"=CASE
      WHEN lower(u.email)=ANY($1) OR EXISTS (SELECT 1 FROM "LabRosterMember" r WHERE r."userId"=u.id AND r."isYearHead")
      THEN 'PRESIDENT'::"OrgRole" ELSE 'MEMBER'::"OrgRole" END
      WHERE u."orgRole" IN ('PRESIDENT','VICE_PRESIDENT') OR lower(u.email)=ANY($1)
      OR EXISTS (SELECT 1 FROM "LabRosterMember" r WHERE r."userId"=u.id AND r."isYearHead")`, [locked]);
    await c.query('COMMIT');
    console.log('YEAR_HEAD_ADMIN_POLICY_APPLIED', JSON.stringify({ rosterRows: roster.rowCount, userRows: users.rowCount, protectedAccounts: keep.rowCount }));
  } catch (e) { await c.query('ROLLBACK'); throw e; }
  finally { await c.end(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
