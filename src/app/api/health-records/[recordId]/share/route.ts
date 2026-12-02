import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ recordId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid sharing request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || typeof (body as Record<string, unknown>).appointmentId !== "string") {
    return NextResponse.json({ error: "Choose an appointment to share this record with." }, { status: 400 });
  }

  const { recordId } = await params;
  const appointmentId = (body as { appointmentId: string }).appointmentId;
  const [record, appointment] = await Promise.all([
    prisma.healthRecord.findUnique({ where: { id: recordId }, select: { id: true, userId: true, familyProfileId: true } }),
    prisma.appointment.findFirst({
      where: { id: appointmentId },
      select: { id: true, userId: true, familyProfileId: true },
    }),
  ]);
  const recordAuthorized = record && (record.familyProfileId
    ? await getFamilyProfileAccess(session.user.id, record.familyProfileId, "records.manage")
    : record.userId === session.user.id);
  const appointmentAuthorized = appointment && (record?.familyProfileId
    ? appointment.familyProfileId === record.familyProfileId &&
      !!await getFamilyProfileAccess(session.user.id, record.familyProfileId, "appointments.view")
    : appointment.userId === session.user.id && !appointment.familyProfileId);
  if (!record || !appointment || !recordAuthorized || !appointmentAuthorized) {
    return NextResponse.json({ error: "Record or appointment not found." }, { status: 404 });
  }

  const share = await prisma.healthRecordShare.upsert({
    where: { recordId_appointmentId: { recordId, appointmentId } },
    create: { recordId, appointmentId },
    update: { revokedAt: null, createdAt: new Date() },
    select: { id: true },
  });
  return NextResponse.json({ share }, { status: 201 });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ recordId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid sharing request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || typeof (body as Record<string, unknown>).appointmentId !== "string") {
    return NextResponse.json({ error: "Choose a shared appointment." }, { status: 400 });
  }
  const { recordId } = await params;
  const appointmentId = (body as { appointmentId: string }).appointmentId;
  const [record, appointment] = await Promise.all([
    prisma.healthRecord.findUnique({ where: { id: recordId }, select: { userId: true, familyProfileId: true } }),
    prisma.appointment.findUnique({ where: { id: appointmentId }, select: { userId: true, familyProfileId: true } }),
  ]);
  if (!record || !appointment) {
    return NextResponse.json({ error: "Active share not found." }, { status: 404 });
  }
  const recordAuthorized = record.familyProfileId
    ? await getFamilyProfileAccess(session.user.id, record.familyProfileId, "records.manage")
    : record.userId === session.user.id;
  const appointmentAuthorized = record.familyProfileId
    ? appointment.familyProfileId === record.familyProfileId &&
      !!await getFamilyProfileAccess(session.user.id, record.familyProfileId, "appointments.view")
    : appointment.userId === session.user.id && !appointment.familyProfileId;
  if (!recordAuthorized || !appointmentAuthorized) {
    return NextResponse.json({ error: "Active share not found." }, { status: 404 });
  }
  const result = await prisma.healthRecordShare.updateMany({
    where: {
      recordId,
      appointmentId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
  if (!result.count) {
    return NextResponse.json({ error: "Active share not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
