type QueryValue = string | string[] | undefined;

function boundedInteger(value: QueryValue, min: number, max: number): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export function calendarSelection(query: { y?: QueryValue; m?: QueryValue; day?: QueryValue }, now = new Date()) {
  const year = boundedInteger(query.y, 1900, 9999) ?? now.getFullYear();
  const month = (boundedInteger(query.m, 1, 12) ?? now.getMonth() + 1) - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return { year, month, selectedDay: boundedInteger(query.day, 1, daysInMonth) };
}
