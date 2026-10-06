const assert = require("node:assert/strict");
const { calendarDayKey } = require("../src/lib/calendar-day-key.ts");
assert.equal(calendarDayKey(new Date("2026-10-05T17:01:00Z"), "Asia/Bangkok"), "2026-10-06");
assert.equal(calendarDayKey(new Date("2026-10-05T16:59:00Z"), "Asia/Bangkok"), "2026-10-05");
assert.equal(calendarDayKey(new Date("2026-10-05T17:01:00Z"), "UTC"), "2026-10-05");
assert.equal(calendarDayKey(new Date("2026-12-31T18:00:00Z"), "Asia/Bangkok"), "2027-01-01");
console.log("CALENDAR_DAY_BOUNDARY_AND_TIME_ZONE_PASSED");
