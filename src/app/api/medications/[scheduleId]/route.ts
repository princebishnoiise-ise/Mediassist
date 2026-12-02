import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseMedicationScheduleInput } from "@/lib/medication-schedule";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ scheduleId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid medication schedule." }, { status: 400 });
  }
  const input = parseMedicationScheduleInput(body);
  if (!input) {
    return NextResponse.json({ error: "Check the medication, dosage, frequency, times, dates, and timezone." }, { status: 400 });
  }

  const { scheduleId } = await params;
  const existingSchedule = await prisma.medicationSchedule.findUnique({
    where: { id: scheduleId },
    select: { id: true, userId: true, familyProfileId: true },
  });
  if (
    !existingSchedule ||
    (existingSchedule.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, existingSchedule.familyProfileId, "medications.manage")
      : existingSchedule.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Medication schedule not found." }, { status: 404 });
  }
  const updatedCount = await prisma.$transaction(async (transaction) => {
    const result = await transaction.medicationSchedule.updateMany({
      where: { id: scheduleId },
      data: {
        name: input.name,
        dosage: input.dosage,
        frequency: input.frequency,
        daysOfWeek: JSON.stringify(input.daysOfWeek),
        timesOfDay: JSON.stringify(input.timesOfDay),
        startDate: input.startDate,
        endDate: input.endDate,
        timezone: input.timezone,
      },
    });
    if (result.count) {
      await transaction.medicationDose.deleteMany({
        where: { scheduleId, status: "PENDING", scheduledFor: { gte: new Date() } },
      });
    }
    return result.count;
  });
  if (!updatedCount) {
    return NextResponse.json({ error: "Medication schedule not found." }, { status: 404 });
  }
  const schedule = await prisma.medicationSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) {
    return NextResponse.json({ error: "Medication schedule could not be reloaded." }, { status: 500 });
  }
  return NextResponse.json({
    schedule: {
      ...schedule,
      daysOfWeek: input.daysOfWeek,
      timesOfDay: input.timesOfDay,
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ scheduleId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { scheduleId } = await params;
  const schedule = await prisma.medicationSchedule.findUnique({
    where: { id: scheduleId },
    select: { id: true, userId: true, familyProfileId: true },
  });
  if (
    !schedule ||
    (schedule.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, schedule.familyProfileId, "medications.manage")
      : schedule.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Medication schedule not found." }, { status: 404 });
  }
  const result = await prisma.medicationSchedule.deleteMany({
    where: { id: scheduleId },
  });
  if (!result.count) {
    return NextResponse.json({ error: "Medication schedule not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
