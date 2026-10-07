const assert = require('node:assert/strict');
const Module = require('node:module');
const { effectiveRole } = require('../src/lib/admin-view.ts');
const { canViewTask } = require('../src/lib/permissions.ts');
const { canViewMeeting } = require('../src/lib/meeting-perms.ts');
const { projectVisibility, issueVisibility, taskVisibility, meetingVisibility } = require('../src/lib/visibility.ts');

// Fixtures interpret the emitted predicates; this does not replace live SQL tests.
function matches(row, where) {
  return Object.entries(where ?? {}).every(([key, value]) => {
    if (key === 'AND') return value.every(filter => matches(row, filter));
    if (key === 'OR') return value.some(filter => matches(row, filter));
    if (value === null || typeof value !== 'object') return row[key] === value;
    if ('some' in value) return (row[key] ?? []).some(item => matches(item, value.some));
    if ('in' in value) return value.in.includes(row[key]);
    if ('not' in value) return row[key] !== value.not;
    return row[key] != null && matches(row[key], value);
  });
}
const outsider = { id: 'outsider', orgRole: 'MEMBER', departmentIds: ['finance'], projectIds: [] };
const receiver = { ...outsider, id: 'receiver', departmentIds: ['tech'] };
const projectMember = { ...outsider, id: 'invited', projectIds: ['private'] };
const creator = { ...outsider, id: 'creator' };
const admin = { ...outsider, id: 'admin', orgRole: 'PRESIDENT', realOrgRole: 'PRESIDENT' };
const privateProject = { id: 'private', createdById: 'creator', status: 'ACTIVE', members: [{ userId: 'invited' }], requiredDepartments: [{ departmentId: 'tech' }] };
const issue = { id: 'issue', raisedByUserId: 'reporter', targetDepartmentId: 'tech', targetProjectId: 'private', updatedAt: new Date() };
const task = { id: 'task', projectId: 'private', isPublic: false };
const meeting = { id: 'meeting', scope: 'DEPARTMENT', departments: [{ departmentId: 'tech' }] };
for (const viewer of [outsider, receiver, projectMember, creator, admin]) {
  assert.equal(matches(privateProject, projectVisibility(viewer)), viewer !== outsider);
  assert.equal(matches(issue, issueVisibility(viewer)), viewer === receiver || viewer === admin);
  assert.equal(matches(task, taskVisibility(viewer)), canViewTask(viewer, task));
  assert.equal(matches(meeting, meetingVisibility(viewer)), canViewMeeting(viewer, meeting.scope, ['tech']));
}
assert.equal(matches(issue, issueVisibility({ ...outsider, id: 'reporter' })), true);
assert.equal(canViewTask(outsider, task), false, 'A new user must not see private tasks');
assert.equal(canViewTask(outsider, { ...task, isPublic: true }), true);
assert.equal(canViewTask(outsider, { ...task, projectId: null }), true);
assert.equal(canViewMeeting(outsider, 'HEADS', []), false);
assert.equal(canViewMeeting({ ...outsider, orgRole: 'DEPT_HEAD' }, 'HEADS', []), true);
assert.equal(effectiveRole('MEMBER', 'admin'), 'MEMBER', 'A forged mode cookie never grants admin');
assert.equal(effectiveRole('PRESIDENT', 'user'), 'MEMBER');
assert.equal(matches(privateProject, projectVisibility({ ...admin, orgRole: effectiveRole(admin.orgRole, 'user') })), false);

let viewer = outsider;
let cookieWrites = 0;
let fileReads = 0;
const findMany = rows => async ({ where }) => rows.filter(row => matches(row, where));
const fakeDb = {
  project: {
    findMany: findMany([privateProject]),
    findFirst: async ({ where }) => matches(privateProject, where) ? privateProject : null,
    findUniqueOrThrow: async () => ({ ...privateProject, members: [] }),
  },
  helpRequest: {
    findMany: findMany([issue]),
    findFirst: async ({ where }) => matches(issue, where) ? issue : null,
    findUniqueOrThrow: async () => issue,
  },
  task: { findMany: findMany([task]) },
  meeting: { findMany: findMany([meeting]) },
  userDepartment: { findUnique: async () => viewer.departmentIds.includes('tech') ? {} : null },
  boardItem: { findUnique: async () => ({ departmentId: 'tech', fileUrl: 'tech/report.pdf' }) },
  meetingMinute: { findFirst: async ({ where }) => matches(meeting, where.meeting) ? { fileUrl: 'meeting/report.pdf' } : null },
  taskComment: { findFirst: async ({ where }) => matches(task, where.task) ? { fileUrl: 'comments/report.pdf' } : null },
};
const mocks = {
  '@/auth': { auth: async () => ({ user: viewer }) },
  '@/lib/db': { db: fakeDb },
  'next/navigation': { notFound() { throw new Error('NOT_FOUND'); }, redirect(path) { throw new Error(`REDIRECT:${path}`); } },
  'next/cache': { revalidatePath() {} },
  'next/headers': { cookies: async () => ({ set() { cookieWrites++; }, delete() {} }) },
  '@/lib/activity': { logActivity: async () => {} },
  '@/lib/notify': { notifyUsers: async () => {}, memberIdsOfDepartments: async () => [] },
  '@/lib/events': { emit() {} },
  '@/lib/i18n': { getT: async () => ({ t: (th, en) => en, locale: 'en' }) },
  '@/lib/private-file': { fileNotFound: () => Response.json({}, { status: 404 }), privateFile: async () => { fileReads++; return new Response('file'); } },
};
const originalLoad = Module._load;
Module._load = function(name, ...args) { return mocks[name] ?? originalLoad.call(this, name, ...args); };
const ProjectDetail = require('../src/app/(app)/projects/[id]/page.tsx').default;
const IssueDetail = require('../src/app/(app)/requests/[id]/page.tsx').default;
const { requestToJoin, updateProjectStatus } = require('../src/app/(app)/projects/actions.ts');
const { updateHelpRequestStatus } = require('../src/app/(app)/requests/actions.ts');
const { changeAdminView } = require('../src/app/(app)/actions.ts');
const { visibleActivity, visibleNotifications } = require('../src/lib/visible-activity.ts');
const boardFile = require('../src/app/api/board-files/[itemId]/route.ts').GET;
const meetingFile = require('../src/app/api/meeting-files/[minuteId]/route.ts').GET;
const commentFile = require('../src/app/api/comment-files/[commentId]/route.ts').GET;
Module._load = originalLoad;
const form = values => { const result = new FormData(); for (const [key, value] of Object.entries(values)) result.set(key, value); return result; };
async function main() {
  const req = new Request('https://worky.example/file');
  for (const get of [boardFile, meetingFile, commentFile]) assert.equal((await get(req, { params: Promise.resolve({}) })).status, 404);
  assert.equal(fileReads, 0, 'Denied downloads must never touch file bytes');
  viewer = receiver;
  assert.equal((await boardFile(req, { params: Promise.resolve({}) })).status, 200);
  assert.equal((await meetingFile(req, { params: Promise.resolve({}) })).status, 200);
  viewer = projectMember;
  assert.equal((await commentFile(req, { params: Promise.resolve({}) })).status, 200);
  assert.equal(fileReads, 3);
  viewer = outsider;
  await assert.rejects(ProjectDetail({ params: Promise.resolve({ id: 'private' }) }), /NOT_FOUND/);
  await assert.rejects(IssueDetail({ params: Promise.resolve({ id: 'issue' }), searchParams: Promise.resolve({}) }), /NOT_FOUND/);
  await assert.rejects(requestToJoin(form({ projectId: 'private' })), /Forbidden/);
  await assert.rejects(updateProjectStatus(form({ projectId: 'private', status: 'OPEN' })), /Forbidden/);
  await assert.rejects(updateHelpRequestStatus(form({ id: 'issue', status: 'RESOLVED' })), /Forbidden/);
  const logs = [{ action: 'task.create', targetId: 'task' }, { action: 'project.create', targetId: 'private' }, { action: 'helprequest.create', targetId: 'issue' }, { action: 'announcement.create', targetId: 'public' }];
  assert.deepEqual(await visibleActivity(outsider, logs), [logs[3]]);
  assert.equal((await visibleNotifications(outsider, [{ link: '/tasks/task' }, { link: '/projects/private' }, { link: '/requests/issue' }])).length, 0);
  assert.equal((await visibleNotifications(receiver, [{ link: '/requests/issue' }])).length, 1);
  await assert.rejects(changeAdminView(form({ mode: 'admin' })), /Forbidden/);
  assert.equal(cookieWrites, 0);
  viewer = { ...admin, orgRole: 'MEMBER', viewAsUser: true };
  await assert.rejects(changeAdminView(form({ mode: 'admin' })), /REDIRECT:\/lab-ops-7c92d4/);
  assert.equal(cookieWrites, 1, 'A real admin can exit the restricted user view');
  console.log('VISIBILITY_DIRECT_URL_ACTION_FEED_NOTIFICATION_AND_ADMIN_VIEW_PASSED');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
