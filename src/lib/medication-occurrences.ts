import {
  localDateTimeToUtc,
  localDayOfWeek,
  parseJsonNumberArray,
  parseJsonStringArray,
} from "@/lib/reminder-time";

type ScheduleForOccurrences = {
  id: string;
  frequency: string;
  daysOfWeek: string;
  timesOfDay: string;
  startDate: string;
  endDate: string | null;
  timezone: string;
};

export function medicationOccurrencesForDates(schedule: ScheduleForOccurrences, dates: string[]) {
  const daysOfWeek = parseJsonNumberArray(schedule.daysOfWeek);
  const timesOfDay = parseJsonStringArray(schedule.timesOfDay);
  const occurrences: {
    scheduleId: string;
    scheduledFor: Date;
    localDate: string;
    localTime: string;
  }[] = [];

  for (const localDate of dates) {
    if (localDate < schedule.startDate || (schedule.endDate && localDate > schedule.endDate)) continue;
    if (schedule.frequency === "SELECTED_DAYS" && !daysOfWeek.includes(localDayOfWeek(localDate))) continue;
    for (const localTime of timesOfDay) {
      const scheduledFor = localDateTimeToUtc(localDate, localTime, schedule.timezone);
      if (scheduledFor) occurrences.push({ scheduleId: schedule.id, scheduledFor, localDate, localTime });
    }
  }
  return occurrences;
}
