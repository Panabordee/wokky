const assert = require('node:assert/strict');
const Module = require('node:module');
let user, departments, changedMemberships, yearHead;
const db = {
  department: { findMany: async ({ where }) => where.id.in.filter(id => ['tech', 'academic'].includes(id)).map(id => ({ id, name: id })) },
  labRosterMember: { findUnique: async () => ({ isYearHead: yearHead }) },
  $transaction: async callback => callback({
    user: { update: async ({ where, data }) => { assert.equal(where.id, 'self'); Object.assign(user, data); } },
    userDepartment: {
      findFirst: async () => ({ departmentId: 'academic' }),
      deleteMany: async ({ where }) => { assert.equal(where.userId, 'self'); changedMemberships = true; },
      createMany: async ({ data }) => { departments = data; },
    },
    labRosterMember: { updateMany: async ({ where, data }) => { assert.equal(where.userId, 'self'); assert.deepEqual(Object.keys(data), ['departmentNames']); } },
  }),
};
const mocks = {
  'next/cache': { revalidatePath() {} },
  'next/navigation': { redirect(url) { throw Error('REDIRECT:' + url); } },
  '@/auth': { auth: async () => ({ user: { id: 'self' } }) },
  '@/lib/db': { db },
  '@/lib/uploads': {}, '@/lib/activity': { logActivity: async () => {} }, '@/lib/events': { emit() {} },
};
const load = Module._load;
Module._load = function(name, ...args) { return mocks[name] ?? load.call(this, name, ...args); };
const { changeMyDepartments } = require('../src/app/(app)/profile/actions.ts');
const { isYearHeadUser } = require('../src/lib/admin-grants.ts');
Module._load = load;
const { rosterAdmin } = require('../src/lib/roster-policy.ts');
(async () => {
  user = { orgRole: 'MEMBER', yearLevel: 'YEAR_2', isYearHead: false }; changedMemberships = false;
  const form = new FormData(); form.append('departmentIds', 'tech'); form.append('departmentIds', 'academic');
  form.set('orgRole', 'PRESIDENT'); form.set('isYearHead', 'true'); form.set('userId', 'someone-else');
  await assert.rejects(changeMyDepartments(form), /departmentsSaved=1/);
  assert.equal(user.orgRole, 'MEMBER'); assert.equal(user.isYearHead, false); assert.equal(user.yearLevel, 'YEAR_2');
  assert.deepEqual(departments.map(row => row.userId), ['self', 'self']);
  assert.equal(departments.find(row => row.departmentId === 'academic').isPrimary, true);
  changedMemberships = false; form.append('departmentIds', 'invalid');
  await assert.rejects(changeMyDepartments(form), /error=department/); assert.equal(changedMemberships, false);
  yearHead = false; assert.equal(await isYearHeadUser('ipon'), false);
  yearHead = true; assert.equal(await isYearHeadUser('head'), true);
  assert.equal(rosterAdmin({ isYearHead: false, departments: ['TechOps'] }), false);
  assert.equal(rosterAdmin({ isYearHead: true, departments: [] }), true);
  console.log('PROFILE_SELF_ONLY_AND_YEAR_HEAD_AUTHORITY_PASSED');
})().catch(error => { console.error(error); process.exitCode = 1; });
