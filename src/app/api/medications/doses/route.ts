import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addLocalCalendarDays,
  localDateInTimeZone,
} from "@/lib/reminder-time";
import { medicationOccurrencesForDates } from "@/lib/medication-occurrences";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const requestedDays = Number(new URL(request.url).searchParams.get("days") || "30");
  const profileId = new URL(request.url).searchParams.get("profileId") || "";
  if (!Number.isInteger(requestedDays) || requestedDays < 1 || requestedDays > 31) {
    return NextResponse.json({ error: "History range must be between 1 and 31 days." }, { status: 400 });
  }
  if (profileId && !await getFamilyProfileAccess(session.user.id, profileId, "medications.view")) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }

  const schedules = await prisma.medicationSchedule.findMany({
    where: profileId
      ? { familyProfileId: profileId }
      : { userId: session.user.id, familyProfileId: null },
  });
  const now = new Date();
  const occurrences: {
    scheduleId: string;
    scheduledFor: Date;
    localDate: string;
    localTime: string;
  }[] = [];

  try {
    for (const schedule of schedules) {
      const today = localDateInTimeZone(now, schedule.timezone);
      const dates = Array.from({ length: requestedDays }, (_, offset) =>
        addLocalCalendarDays(today, -(requestedDays - offset - 1)),
      );
      occurrences.push(...medicationOccurrencesForDates(schedule, dates));
    }
  } catch (error) {
    console.error("Could not calculate medication schedule occurrences:", error);
    return NextResponse.json({ error: "Medication schedule data is invalid." }, { status: 500 });
  }

  if (occurrences.length) {
    await Promise.all(occurrences.map((dose) => prisma.medicationDose.upsert({
      where: {
        scheduleId_localDate_localTime: {
          scheduleId: dose.scheduleId,
          localDate: dose.localDate,
          localTime: dose.localTime,
        },
      },
      create: dose,
      update: {},
    })));
  }
  const staleBefore = new Date(now.getTime() - 12 * 60 * 60 * 1000);
  await prisma.medicationDose.updateMany({
    where: {
      schedule: profileId
        ? { familyProfileId: profileId }
        : { userId: session.user.id, familyProfileId: null },
      status: "PENDING",
      scheduledFor: { lt: staleBefore },
    },
    data: { status: "MISSED", recordedAt: now },
  });

  const historyStart = new Date(now.getTime() - requestedDays * 24 * 60 * 60 * 1000);
  const doses = await prisma.medicationDose.findMany({
    where: {
      schedule: profileId
        ? { familyProfileId: profileId }
        : { userId: session.user.id, familyProfileId: null },
      scheduledFor: { gte: historyStart },
    },
    include: {
      schedule: {
        select: { id: true, name: true, dosage: true, timezone: true },
      },
    },
    orderBy: { scheduledFor: "desc" },
  });
  return NextResponse.json({ doses }, { headers: { "Cache-Control": "private, no-store" } });
}
