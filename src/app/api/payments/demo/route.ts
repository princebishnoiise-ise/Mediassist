import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getNextAppointmentDate } from "@/lib/appointment-schedule";
import { isLocalDemoPaymentMode } from "@/lib/payment-mode";
import { getFamilyProfileAccess } from "@/lib/family-access";

export const runtime = "nodejs";

class SlotReservationError extends Error {}

export async function POST(request: Request) {
  if (!isLocalDemoPaymentMode()) {
    return NextResponse.json({ error: "Local demo payments are disabled." }, { status: 404 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in before booking a consultation." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid demo payment request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid demo payment request." }, { status: 400 });
  }

  const { doctorId, type, slotDay, slotTime, method, familyProfileId: familyProfileIdValue } = body as Record<string, unknown>;
  if (
    typeof doctorId !== "string" ||
    (type !== "IN_CLINIC" && type !== "VIDEO") ||
    typeof slotDay !== "string" ||
    typeof slotTime !== "string" ||
    (method !== "DEMO_CARD" && method !== "DEMO_UPI") ||
    (familyProfileIdValue !== undefined && typeof familyProfileIdValue !== "string")
  ) {
    return NextResponse.json({ error: "Choose a valid doctor, appointment, slot, and demo method." }, { status: 400 });
  }
  const familyProfileId = typeof familyProfileIdValue === "string" ? familyProfileIdValue : "";
  if (familyProfileId && !await getFamilyProfileAccess(session.user.id, familyProfileId, "appointments.manage")) {
    return NextResponse.json({ error: "Family profile not found or you cannot book appointments for it." }, { status: 404 });
  }

  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) {
    return NextResponse.json({ error: "Doctor not found." }, { status: 404 });
  }
  if (type === "VIDEO" && !doctor.videoAvailable) {
    return NextResponse.json({ error: "Video consultation is not available for this doctor." }, { status: 400 });
  }

  const scheduledAt = getNextAppointmentDate(slotDay, slotTime);
  if (!scheduledAt) {
    return NextResponse.json({ error: "That appointment time is invalid." }, { status: 400 });
  }

  const amount = doctor.fee + Math.round(doctor.fee * 0.05);
  const paymentId = `demo_${randomBytes(12).toString("hex")}`;
  const now = new Date();

  try {
    const payment = await prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findFirst({
        where: {
          doctorId,
          day: slotDay,
          time: slotTime,
          type,
          booked: false,
          OR: [{ reservedUntil: null }, { reservedUntil: { lte: now } }],
        },
        select: { id: true },
      });
      if (!slot) {
        throw new SlotReservationError("That slot is no longer available.");
      }

      const receipt = await tx.paymentReceipt.create({
        data: {
          paymentId,
          userId: session.user.id,
          familyProfileId: familyProfileId || null,
          doctorId,
          slotId: slot.id,
          appointmentType: type,
          slotDay,
          slotTime,
          scheduledAt,
          amount,
          method,
          status: "DEMO_PAID",
        },
      });
      const reservation = await tx.slot.updateMany({
        where: {
          id: slot.id,
          booked: false,
          OR: [{ reservedUntil: null }, { reservedUntil: { lte: new Date() } }],
        },
        data: {
          reservationId: receipt.id,
          reservedUntil: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      if (reservation.count !== 1) {
        throw new SlotReservationError("That slot was just reserved by another patient.");
      }
      return receipt;
    });

    return NextResponse.json(
      { paymentId: payment.paymentId, amount: payment.amount, method: payment.method, status: payment.status },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof SlotReservationError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
