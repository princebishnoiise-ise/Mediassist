const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function getNextAppointmentDate(day: string, time: string, now = new Date()) {
  const weekdayIndex = WEEKDAYS.indexOf(day);
  const timeMatch = /^(\d{1,2}):(\d{2})\s(AM|PM)$/i.exec(time);
  if (weekdayIndex < 0 || !timeMatch) return null;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  const year = Number(value("year"));
  const month = Number(value("month"));
  const date = Number(value("day"));
  const currentWeekday = WEEKDAYS.indexOf(value("weekday") || "");
  const currentHour = Number(value("hour"));
  const currentMinute = Number(value("minute"));
  if ([year, month, date, currentWeekday, currentHour, currentMinute].some(Number.isNaN)) return null;

  let hour = Number(timeMatch[1]) % 12;
  if (timeMatch[3].toUpperCase() === "PM") hour += 12;
  const minute = Number(timeMatch[2]);
  if (minute > 59) return null;

  let daysAhead = (weekdayIndex - currentWeekday + 7) % 7;
  if (
    daysAhead === 0 &&
    (hour < currentHour || (hour === currentHour && minute <= currentMinute))
  ) {
    daysAhead = 7;
  }

  return new Date(Date.UTC(year, month - 1, date + daysAhead, hour - 5, minute - 30));
}
