import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canAccessFamilyProfile, getFamilyProfileAccess } from "@/lib/family-access";
import { prisma } from "@/lib/prisma";

type TimelineEvent = {
  id: string;
  category: "Appointment" | "Diagnostic" | "Medical record" | "Follow-up" | "Medication";
  title: string;
  occurredAt: Date;
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ profileId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { profileId } = await params;
  const profile = await getFamilyProfileAccess(session.user.id, profileId, "timeline.view");
  if (!profile) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }

  const canViewAppointments = canAccessFamilyProfile(profile, session.user.id, "appointments.view");
  const canViewRecords = canAccessFamilyProfile(profile, session.user.id, "records.view");
  const canViewMedications = canAccessFamilyProfile(profile, session.user.id, "medications.view");
  const [appointments, diagnostics, records, tasks, schedules] = await Promise.all([
    canViewAppointments
      ? prisma.appointment.findMany({
          where: { familyProfileId: profile.id },
          select: { id: true, type: true, scheduledAt: true, createdAt: true, doctor: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : [],
    canViewAppointments
      ? prisma.diagnosticBooking.findMany({
          where: { familyProfileId: profile.id },
          select: { id: true, packageName: true, scheduledAt: true },
          orderBy: { scheduledAt: "desc" },
          take: 25,
        })
      : [],
    canViewRecords
      ? prisma.healthRecord.findMany({
          where: { familyProfileId: profile.id },
          select: { id: true, title: true, recordDate: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : [],
    prisma.careTask.findMany({
      where: { familyProfileId: profile.id },
      select: { id: true, title: true, dueAt: true, createdAt: true, status: true },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    canViewMedications
      ? prisma.medicationSchedule.findMany({
          where: { familyProfileId: profile.id },
          select: { id: true, name: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : [],
  ]);
  const events: TimelineEvent[] = [
    ...appointments.map((item) => ({
      id: `appointment-${item.id}`,
      category: "Appointment" as const,
      title: `${item.doctor.name} · ${item.type === "VIDEO" ? "Video consultation" : "In-clinic visit"}`,
      occurredAt: item.scheduledAt || item.createdAt,
    })),
    ...diagnostics.map((item) => ({
      id: `diagnostic-${item.id}`,
      category: "Diagnostic" as const,
      title: item.packageName,
      occurredAt: item.scheduledAt,
    })),
    ...records.map((item) => ({
      id: `record-${item.id}`,
      category: "Medical record" as const,
      title: item.title,
      occurredAt: item.recordDate || item.createdAt,
    })),
    ...tasks.map((item) => ({
      id: `task-${item.id}`,
      category: "Follow-up" as const,
      title: item.title,
      occurredAt: item.dueAt || item.createdAt,
    })),
    ...schedules.map((item) => ({
      id: `medication-${item.id}`,
      category: "Medication" as const,
      title: item.name,
      occurredAt: item.createdAt,
    })),
  ].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()).slice(0, 40);

  return NextResponse.json({ events }, { headers: { "Cache-Control": "private, no-store" } });
}
