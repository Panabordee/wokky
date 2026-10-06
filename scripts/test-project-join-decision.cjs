const assert = require('node:assert/strict');
const Module = require('node:module');
let status, members, notices, failMembership;
const request = { id: 'request', projectId: 'project', userId: 'member' };
const tx = {
  projectJoinRequest: { updateMany: async ({ where, data }) => {
    assert.equal(where.status, 'PENDING');
    if (status !== 'PENDING') return { count: 0 };
    status = data.status; return { count: 1 };
  } },
  projectMember: { upsert: async () => {
    if (failMembership) throw new Error('Database unavailable');
    members++;
  } },
};
const db = {
  projectJoinRequest: { findUniqueOrThrow: async () => request },
  project: { findUniqueOrThrow: async () => ({ createdById: 'lead', members: [] }) },
  $transaction: async callback => {
    const before = { status, members };
    try { return await callback(tx); }
    catch (error) { status = before.status; members = before.members; throw error; }
  },
};
const mocks = {
  'next/cache': { revalidatePath() {} },
  'next/navigation': { redirect() {} },
  '@/auth': { auth: async () => ({ user: { id: 'lead', orgRole: 'MEMBER', departmentIds: [], projectIds: [] } }) },
  '@/lib/db': { db },
  '@/lib/project-permissions': { canManageProject: () => true },
  '@/lib/activity': { logActivity: async () => {} },
  '@/lib/notify': { notifyUsers: async () => { notices++; } },
  '@/lib/events': { emit() {} },
};
const original = Module._load;
Module._load = function(name, ...args) { return mocks[name] ?? original.call(this, name, ...args); };
const { decideJoinRequest } = require('../src/app/(app)/projects/actions.ts');
Module._load = original;
const reset = () => { status = 'PENDING'; members = notices = 0; failMembership = false; };
const decide = decision => { const form = new FormData(); form.set('requestId', 'request'); form.set('decision', decision); return decideJoinRequest(form); };
(async () => {
  reset(); await decide('approve'); await decide('reject');
  assert.equal(status, 'APPROVED'); assert.equal(members, 1); assert.equal(notices, 1);
  reset(); await decide('reject'); await decide('approve');
  assert.equal(status, 'REJECTED'); assert.equal(members, 0); assert.equal(notices, 1);
  reset(); failMembership = true; await assert.rejects(decide('approve'), /Database unavailable/);
  assert.equal(status, 'PENDING'); assert.equal(members, 0); assert.equal(notices, 0);
  console.log('PROJECT_JOIN_DECISION_RETRY_AND_ROLLBACK_PASSED');
})().catch(error => { console.error(error); process.exitCode = 1; });
