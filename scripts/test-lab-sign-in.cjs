const assert = require('node:assert/strict');
const Module = require('node:module');
let state;
const fakeDb = { $transaction: async callback => callback({
  user: {
    findUnique: async ({ where }) => state.users.find(user => Object.entries(where).every(([key, value]) => user[key] === value)) ?? null,
    update: async ({ where, data }) => Object.assign(state.users.find(user => user.id === where.id), data),
    updateMany: async ({ where, data }) => { const user = state.users.find(user => user.id === where.id && (user.avatarUrl ?? null) === where.avatarUrl); if (!user) return { count: 0 }; Object.assign(user, data); return { count: 1 }; },
    create: async ({ data }) => { const user = { id: `user-${state.users.length}`, deletedAt: null, ...data }; state.users.push(user); return user; },
  },
  labRosterMember: {
    findUnique: async ({ where }) => state.members.find(member => member.userId === where.userId) ?? null,
    findMany: async () => state.members,
    updateMany: async ({ where, data }) => { const member = state.members.find(member => member.id === where.id && member.userId === null); if (!member) return { count: 0 }; Object.assign(member, data); return { count: 1 }; },
  },
  department: { upsert: async ({ create }) => ({ id: create.name, ...create }) },
  userDepartment: { upsert: async ({ create }) => state.departments.push(create) },
}) };
const load = Module._load;
Module._load = function(request, ...args) { return request === '@/lib/db' ? { db: fakeDb } : load.call(this, request, ...args); };
const { signInLabMember } = require('../src/lib/lab-sign-in.ts');
const { matchRosterName } = require('../src/lib/roster-name.ts');
Module._load = load;
const member = () => ({ id: 'member-1', name: 'Example Person', thaiName: 'นางสาวตัวอย่าง บุคคล', nickname: 'Test', yearLevel: 'YEAR_2', orgRole: 'MEMBER', departmentNames: ['TechOps', 'Academic'], userId: null });
const reset = () => { state = { users: [], members: [member()], departments: [] }; };
const identity = (overrides = {}) => ({ email: 'member@example.org', sub: 'stable-sub', name: ' Example   PERSON ', ...overrides });
async function main() {
  reset(); assert.equal(await signInLabMember(identity(), false), true);
  assert.equal(state.users[0].orgRole, 'MEMBER');
  const randomAvatar = state.users[0].avatarUrl;
  assert.match(randomAvatar, /^preset:v2-/);
  assert.equal(state.users[0].yearLevel, 'YEAR_2');
  assert.equal(state.members[0].userId, state.users[0].id);
  assert.deepEqual(state.departments.map(row => row.departmentId), ['TechOps', 'Academic']);
  assert.equal(await signInLabMember(identity({ email: 'new@example.org', name: 'Changed Name' }), false), true);
  assert.equal(state.users.length, 1); assert.equal(state.users[0].email, 'new@example.org');
  assert.equal(state.users[0].avatarUrl, randomAvatar);
  assert.equal(await signInLabMember(identity({ email: 'impostor@example.org', sub: 'other-sub' }), false), false);
  reset(); assert.equal(await signInLabMember(identity({ name: 'Unknown Name' }), false), false);
  reset(); state.members.push({ ...member(), id: 'ambiguous' });
  assert.equal(await signInLabMember(identity(), false), false);
  reset(); state.users.push({ id: 'existing', email: 'member@example.org', googleSub: 'different-sub', deletedAt: null });
  assert.equal(await signInLabMember(identity(), false), false);
  reset(); state.users.push({ id: 'existing', email: 'member@example.org', googleSub: 'stable-sub', deletedAt: new Date() });
  assert.equal(await signInLabMember(identity(), false), false);
  reset(); state.users.push({ id: 'existing', email: 'member@example.org', googleSub: 'stable-sub', orgRole: 'MEMBER', deletedAt: null });
  assert.equal(await signInLabMember(identity(), false), true);
  assert.equal(state.members[0].userId, null); assert.equal(state.users[0].orgRole, 'MEMBER');
  state.users[0].avatarUrl = 'avatars/custom.png';
  assert.equal(await signInLabMember(identity(), false), true);
  assert.equal(state.users[0].avatarUrl, 'avatars/custom.png');
  reset(); assert.equal(matchRosterName(state.members, 'ตัวอย่าง บุคคล').id, 'member-1');
  assert.equal(await signInLabMember(identity({ sub: '' }), false), false);
  console.log('LAB_SIGN_IN_IDENTITY_ROLE_AND_ISOLATION_PASSED');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
