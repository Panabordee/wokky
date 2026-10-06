import { calendarDayKey } from "./calendar-day-key";

export function taskDeadlineState(deadline: Date, now = new Date()) {
  const days = Math.round((Date.parse(calendarDayKey(deadline)) - Date.parse(calendarDayKey(now))) / 86400000);
  return { days, overdue: deadline.getTime() < now.getTime() };
}
