import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getNextAppointmentDate } from "@/lib/appointment-schedule";
import { getFamilyProfileAccess } from "@/lib/family-access";

export const runtime = "nodejs";

class SlotReservationError extends Error {}

function razorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const publicKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  if (
    process.env.RAZORPAY_TEST_MODE !== "true" ||
    !keyId.startsWith("rzp_test_") ||
    keyId !== publicKeyId ||
    !keySecret
  ) {
    return null;
  }
  return { keyId, keySecret };
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const credentials = razorpayCredentials();
  if (!credentials) {
    return NextResponse.json({
      error: "Razorpay test mode is not configured. Add matching rzp_test_ credentials to the local environment.",
    }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
  }
  const { doctorId, type, slotDay, slotTime, familyProfileId: familyProfileIdValue } = body as Record<string, unknown>;
  if (
    typeof doctorId !== "string" ||
    (type !== "IN_CLINIC" && type !== "VIDEO") ||
    typeof slotDay !== "string" ||
    typeof slotTime !== "string" ||
    (familyProfileIdValue !== undefined && typeof familyProfileIdValue !== "string")
  ) {
    return NextResponse.json({ error: "Please choose a valid doctor, appointment type, and slot." }, { status: 400 });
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

  const now = new Date();
  const slot = await prisma.slot.findFirst({
    where: {
      doctorId,
      day: slotDay,
      time: slotTime,
      type,
      booked: false,
      OR: [{ reservedUntil: null }, { reservedUntil: { lte: now } }],
    },
  });
  if (!slot) {
    return NextResponse.json({ error: "That slot is no longer available." }, { status: 409 });
  }

  const amount = doctor.fee + Math.round(doctor.fee * 0.05);
  const receipt = `cl_${randomBytes(12).toString("hex")}`;
  let razorpayResponse: Response;
  try {
    razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amount * 100,
        currency: "INR",
        receipt,
        notes: { userId: session.user.id, doctorId, appointmentType: type },
      }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Razorpay test order request failed:", error);
    return NextResponse.json({ error: "Could not reach Razorpay. Please try again." }, { status: 502 });
  }

  const orderData = (await razorpayResponse.json().catch(() => ({}))) as {
    id?: string;
    amount?: number;
    currency?: string;
  };
  if (
    !razorpayResponse.ok ||
    !orderData.id ||
    orderData.amount !== amount * 100 ||
    orderData.currency !== "INR"
  ) {
    console.error("Razorpay rejected test order creation with status", razorpayResponse.status);
    return NextResponse.json({ error: "Razorpay could not create the test order." }, { status: 502 });
  }
  const razorpayOrderId = orderData.id;

  try {
    await prisma.$transaction(async (tx) => {
      const payment = await tx.paymentReceipt.create({
        data: {
          orderId: razorpayOrderId,
          userId: session.user.id,
          familyProfileId: familyProfileId || null,
          doctorId,
          slotId: slot.id,
          appointmentType: type,
          slotDay,
          slotTime,
          scheduledAt,
          amount,
          method: "PENDING",
          status: "PENDING",
        },
      });
      const reservation = await tx.slot.updateMany({
        where: {
          id: slot.id,
          booked: false,
          OR: [{ reservedUntil: null }, { reservedUntil: { lte: new Date() } }],
        },
        data: {
          reservationId: payment.id,
          reservedUntil: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      if (reservation.count !== 1) {
        throw new SlotReservationError("That slot was just reserved by another patient.");
      }
    });
  } catch (error) {
    if (error instanceof SlotReservationError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({
    orderId: razorpayOrderId,
    keyId: credentials.keyId,
    amount: amount * 100,
    currency: "INR",
    mode: "TEST",
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
