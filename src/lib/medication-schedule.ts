import { isValidLocalDate, isValidLocalTime, isValidTimeZone } from "@/lib/reminder-time";

export type MedicationScheduleInput = {
  name: string;
  dosage: string;
  frequency: "DAILY" | "SELECTED_DAYS";
  daysOfWeek: number[];
  timesOfDay: string[];
  startDate: string;
  endDate: string | null;
  timezone: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseMedicationScheduleInput(value: unknown): MedicationScheduleInput | null {
  if (!isRecord(value)) return null;
  const { name, dosage, frequency, daysOfWeek, timesOfDay, startDate, endDate, timezone } = value;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    typeof dosage !== "string" ||
    !dosage.trim() ||
    dosage.trim().length > 160 ||
    (frequency !== "DAILY" && frequency !== "SELECTED_DAYS") ||
    !Array.isArray(daysOfWeek) ||
    daysOfWeek.length > 7 ||
    daysOfWeek.some((day) => typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 6) ||
    !Array.isArray(timesOfDay) ||
    timesOfDay.length < 1 ||
    timesOfDay.length > 6 ||
    timesOfDay.some((time) => typeof time !== "string" || !isValidLocalTime(time)) ||
    typeof startDate !== "string" ||
    !isValidLocalDate(startDate) ||
    (endDate !== null && typeof endDate !== "string") ||
    (typeof endDate === "string" && (!isValidLocalDate(endDate) || endDate < startDate)) ||
    typeof timezone !== "string" ||
    timezone.length > 80 ||
    !isValidTimeZone(timezone)
  ) {
    return null;
  }
  const normalizedDays = [...new Set(daysOfWeek as number[])].sort((a, b) => a - b);
  const normalizedTimes = [...new Set(timesOfDay as string[])].sort();
  if (normalizedTimes.length !== timesOfDay.length) return null;
  if (frequency === "SELECTED_DAYS" && normalizedDays.length === 0) return null;

  return {
    name: name.trim(),
    dosage: dosage.trim(),
    frequency,
    daysOfWeek: frequency === "DAILY" ? [] : normalizedDays,
    timesOfDay: normalizedTimes,
    startDate,
    endDate: typeof endDate === "string" ? endDate : null,
    timezone,
  };
}
