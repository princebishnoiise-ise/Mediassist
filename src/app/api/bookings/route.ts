import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { getNextAppointmentDate } from "@/lib/appointment-schedule";
import { isLocalDemoPaymentMode } from "@/lib/payment-mode";
import { getFamilyProfileAccess } from "@/lib/family-access";

class BookingConflictError extends Error {}

function bookingId() {
  return `CL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profileId = new URL(request.url).searchParams.get("profileId") || "";
  if (profileId && !await getFamilyProfileAccess(session.user.id, profileId, "appointments.view")) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }
  const appointments = await prisma.appointment.findMany({
    where: profileId
      ? { familyProfileId: profileId }
      : { userId: session.user.id, familyProfileId: null },
    include: { doctor: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ appointments }, { headers: { "Cache-Control": "private, no-store" } });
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
    return NextResponse.json({ error: "Invalid booking request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid booking request." }, { status: 400 });
  }
  const { doctorId, type, slotDay, slotTime, paymentId, familyProfileId: familyProfileIdValue } = body as Record<string, unknown>;
  if (
    typeof doctorId !== "string" ||
    (type !== "IN_CLINIC" && type !== "VIDEO") ||
    typeof slotDay !== "string" ||
    typeof slotTime !== "string" ||
    typeof paymentId !== "string" ||
    (familyProfileIdValue !== undefined && typeof familyProfileIdValue !== "string")
  ) {
    return NextResponse.json({ error: "Please provide valid appointment and payment details." }, { status: 400 });
  }
  const familyProfileId = typeof familyProfileIdValue === "string" ? familyProfileIdValue : "";
  if (familyProfileId && !await getFamilyProfileAccess(session.user.id, familyProfileId, "appointments.manage")) {
    return NextResponse.json({ error: "Family profile not found or you cannot book appointments for it." }, { status: 404 });
  }

  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) {
    return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
  }

  if (type === "VIDEO" && !doctor.videoAvailable) {
    return NextResponse.json({ error: "Video consultation is not available for this doctor." }, { status: 400 });
  }

  const expectedAmount = doctor.fee + Math.round(doctor.fee * 0.05);
  const validPaymentStatuses = isLocalDemoPaymentMode() ? ["PAID", "DEMO_PAID"] : ["PAID"];
  const payment = await prisma.paymentReceipt.findFirst({
    where: {
      paymentId,
      userId: session.user.id,
      familyProfileId: familyProfileId || null,
      amount: expectedAmount,
      doctorId,
      appointmentType: type,
      slotDay,
      slotTime,
      status: { in: validPaymentStatuses },
      consumedAt: null,
    },
  });
  if (!payment) {
    return NextResponse.json({ error: "A valid, unused payment for this consultation is required." }, { status: 402 });
  }
  const scheduledAt = payment.scheduledAt || getNextAppointmentDate(slotDay, slotTime);
  if (!scheduledAt) {
    return NextResponse.json({ error: "That appointment time is invalid." }, { status: 400 });
  }

  const slot = await prisma.slot.findFirst({
    where: {
      id: payment.slotId,
      doctorId,
      day: slotDay,
      time: slotTime,
      type,
      booked: false,
      reservationId: payment.id,
      reservedUntil: { gt: new Date() },
    },
  });
  if (!slot) {
    return NextResponse.json({ error: "That slot is no longer available." }, { status: 409 });
  }

  const id = bookingId();
  const meetingLink =
    type === "VIDEO" ? `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/consult/${id}` : null;

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      const claimedSlot = await tx.slot.updateMany({
        where: {
          id: slot.id,
          booked: false,
          reservationId: payment.id,
          reservedUntil: { gt: new Date() },
        },
        data: { booked: true, reservationId: null, reservedUntil: null },
      });
      if (claimedSlot.count !== 1) {
        throw new BookingConflictError("That slot is no longer available.");
      }

      const claimedPayment = await tx.paymentReceipt.updateMany({
        where: { id: payment.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      if (claimedPayment.count !== 1) {
        throw new BookingConflictError("That payment has already been used.");
      }

      return tx.appointment.create({
        data: {
          bookingId: id,
          userId: session.user.id,
          familyProfileId: payment.familyProfileId,
          doctorId,
          type,
          slotDay,
          slotTime,
          fee: doctor.fee,
          paymentStatus: payment.status,
          paymentMethod: payment.method,
          meetingLink,
          scheduledAt,
        },
        include: { doctor: true },
      });
    });

    return NextResponse.json({ appointment });
  } catch (error) {
    if (error instanceof BookingConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
