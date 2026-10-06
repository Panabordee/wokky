const assert = require('node:assert/strict');
const { taskDeadlineState } = require('../src/lib/task-deadline.ts');
process.env.TZ = 'Asia/Bangkok';
const now = new Date('2026-10-06T10:00:00+07:00');
assert.deepEqual(taskDeadlineState(new Date('2026-10-06T04:00:00+07:00'), now), { days: 0, overdue: true });
assert.deepEqual(taskDeadlineState(new Date('2026-10-06T23:00:00+07:00'), now), { days: 0, overdue: false });
assert.deepEqual(taskDeadlineState(new Date('2026-10-07T00:00:00+07:00'), now), { days: 1, overdue: false });
assert.deepEqual(taskDeadlineState(new Date('2026-10-05T23:00:00+07:00'), now), { days: -1, overdue: true });
console.log('TASK_DEADLINE_CALENDAR_BOUNDARIES_PASSED');
