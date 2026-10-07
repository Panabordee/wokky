const assert = require("node:assert/strict");
const { calendarSelection } = require("../src/lib/calendar-selection.ts");
const now = new Date(2026, 9, 7);
for (const m of ["hello", "0", "13", "1.5", ["1", "2"]]) {
  assert.deepEqual(calendarSelection({ m }, now), { year: 2026, month: 9, selectedDay: null });
}
for (const y of ["NaN", "0", "10000", "999999999999999999"]) {
  assert.equal(calendarSelection({ y }, now).year, 2026);
}
assert.deepEqual(calendarSelection({ y: "2024", m: "2", day: "29" }, now), { year: 2024, month: 1, selectedDay: 29 });
assert.equal(calendarSelection({ y: "2026", m: "2", day: "29" }, now).selectedDay, null);
assert.equal(calendarSelection({ day: "32" }, now).selectedDay, null);
console.log("CALENDAR_INVALID_URL_AND_LEAP_DAY_PASSED");
