import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseMedicationScheduleInput } from "@/lib/medication-schedule";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profileId = new URL(request.url).searchParams.get("profileId") || "";
  if (profileId && !await getFamilyProfileAccess(session.user.id, profileId, "medications.view")) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }
  const schedules = await prisma.medicationSchedule.findMany({
    where: profileId
      ? { familyProfileId: profileId }
      : { userId: session.user.id, familyProfileId: null },
    orderBy: [{ active: "desc" }, { createdAt: "desc" }],
  });
  try {
    return NextResponse.json({
      schedules: schedules.map((schedule) => ({
        ...schedule,
        daysOfWeek: JSON.parse(schedule.daysOfWeek) as number[],
        timesOfDay: JSON.parse(schedule.timesOfDay) as string[],
      })),
      email: session.user.email || null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not read medication schedule data:", error);
    return NextResponse.json({ error: "Medication schedules could not be opened." }, { status: 500 });
  }
}

export async function POST(request: Request) {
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
  const bodyRecord = body as Record<string, unknown>;
  if (bodyRecord.familyProfileId !== undefined && typeof bodyRecord.familyProfileId !== "string") {
    return NextResponse.json({ error: "Invalid family profile." }, { status: 400 });
  }
  const familyProfileId = typeof bodyRecord.familyProfileId === "string" ? bodyRecord.familyProfileId : "";
  if (familyProfileId && !await getFamilyProfileAccess(session.user.id, familyProfileId, "medications.manage")) {
    return NextResponse.json({ error: "Family profile not found or you cannot manage its medications." }, { status: 404 });
  }

  const schedule = await prisma.medicationSchedule.create({
    data: {
      userId: session.user.id,
      familyProfileId: familyProfileId || null,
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
  return NextResponse.json({
    schedule: {
      ...schedule,
      daysOfWeek: input.daysOfWeek,
      timesOfDay: input.timesOfDay,
    },
  }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
