const assert = require('node:assert/strict');
const Module = require('node:module');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

// Exercise the rendered server page as an ordinary member. DB boundaries are
// mocked; production query execution still needs a live database/browser check.
let selected = false;
let calls;
const member = { id: 'member', name: 'Example Person', nickname: 'Test', departments: [{ department: { name: 'TechOps' } }] };
const fakeDb = {
  user: {
    findFirst: async () => member,
    findMany: async (args) => { calls.people = args; return [member]; },
  },
  task: { findMany: async (args) => {
    calls.tasks = args;
    return [
      { id: 'visible', title: 'Visible task', status: 'IN_PROGRESS', projectId: 'joined', isPublic: false, project: { name: 'Joined project' } },
      { id: 'private', title: 'Private task', status: 'TODO', projectId: 'other', isPublic: false, project: { name: 'Private project' } },
    ];
  } },
  boardItem: { findMany: async (args) => { calls.board = args; return []; } },
  meeting: { findMany: async (args) => { calls.meetings = args; return []; } },
  project: { findMany: async (args) => { calls.projects = args; return [{ id: 'joined', name: 'Joined project', description: null }]; } },
  helpRequest: { findMany: async (args) => { calls.issues = args; return [{ id: 'issue', title: 'Network issue', status: 'OPEN', raisedBy: member, targetDepartment: { name: 'TechOps' } }]; } },
};
const originalLoad = Module._load;
Module._load = function (request, ...args) {
  if (request === '@/lib/db') return { db: fakeDb };
  if (request === '@/auth') return { auth: async () => ({ user: { id: 'viewer', orgRole: 'MEMBER', departmentIds: ['tech'], projectIds: ['joined'] } }) };
  if (request === '@/lib/i18n') return { getT: async () => ({ t: (th, en) => en, locale: 'en' }) };
  if (request === '@/components/page-heading-art') return { PageHeadingArt: () => null };
  if (request === '@/components/icon') return { Icon: () => null };
  if (request === 'next/link') return ({ href, children, ...props }) => React.createElement('a', { ...props, href }, children);
  return originalLoad.call(this, request, ...args);
};
const SearchPage = require('../src/app/(app)/search/page.tsx').default;
Module._load = originalLoad;

async function run(person) {
  selected = !!person;
  calls = {};
  return renderToStaticMarkup(await SearchPage({ searchParams: Promise.resolve({ q: 'Test', ...(selected ? { person } : {}) }) }));
}
async function main() {
  let html = await run();
  assert.match(html, /Lab members/);
  assert.match(html, /Example Person/);
  assert.match(html, /person=member/);
  assert.match(html, /Visible task/);
  assert.doesNotMatch(html, /Private task/);
  assert.match(html, /Lab issues/);
  assert.match(html, /href="\/requests\/issue"/);
  assert.match(html, /Awaiting response/);
  assert.match(html, /Projects/);
  assert.equal(calls.people.where.deletedAt, null);
  assert.equal(calls.people.where.OR.some(filter => 'email' in filter || 'studentId' in filter), false);
  assert.deepEqual(calls.board.where.AND, [{ OR: [{ departmentId: null }, { departmentId: { in: ['tech'] } }] }]);
  html = await run('member');
  assert.match(html, /Unfinished tasks in their projects/);
  assert.equal(calls.tasks.where.AND[0].status.not, 'DONE');
  assert.deepEqual(calls.tasks.where.AND[0].project.members.some, { userId: 'member' });
  assert.equal(calls.issues.where.AND[1].raisedByUserId, 'member');
  assert.equal(calls.board, undefined);
  assert.equal(calls.meetings, undefined);
  assert.doesNotMatch(html, /Private task/);
  console.log('SEARCH_MEMBER_ISSUES_PROJECTS_AND_VISIBILITY_PASSED');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
