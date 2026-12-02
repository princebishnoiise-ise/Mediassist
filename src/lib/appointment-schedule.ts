const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function getNextAppointmentDate(day: string, time: string, now = new Date()) {
  const timeMatch = /^(\d{1,2}):(\d{2})\s(AM|PM)$/i.exec(time);
  if (!timeMatch) return null;

  let hour = Number(timeMatch[1]) % 12;
  if (timeMatch[3].toUpperCase() === "PM") hour += 12;
  const minute = Number(timeMatch[2]);
  if (minute > 59) return null;

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const date = Number(dateMatch[3]);
    const calendarDate = new Date(Date.UTC(year, month - 1, date));
    if (
      calendarDate.getUTCFullYear() !== year ||
      calendarDate.getUTCMonth() !== month - 1 ||
      calendarDate.getUTCDate() !== date
    ) {
      return null;
    }

    const scheduledAt = new Date(Date.UTC(year, month - 1, date, hour - 5, minute - 30));
    return scheduledAt.getTime() > now.getTime() ? scheduledAt : null;
  }

  const weekdayIndex = WEEKDAYS.indexOf(day);
  if (weekdayIndex < 0) return null;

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

  let daysAhead = (weekdayIndex - currentWeekday + 7) % 7;
  if (
    daysAhead === 0 &&
    (hour < currentHour || (hour === currentHour && minute <= currentMinute))
  ) {
    daysAhead = 7;
  }

  return new Date(Date.UTC(year, month - 1, date + daysAhead, hour - 5, minute - 30));
}

export function formatSlotDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  const date = new Date(`${day}T12:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}
