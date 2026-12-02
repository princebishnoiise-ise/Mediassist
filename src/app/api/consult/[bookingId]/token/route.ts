import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPaymentConfirmed } from "@/lib/payment-mode";
import { getFamilyProfileAccess } from "@/lib/family-access";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in before joining the consultation." }, { status: 401 });
  }

  const { bookingId } = await params;
  const appointment = await prisma.appointment.findUnique({
    where: { bookingId },
    include: { doctor: true },
  });
  if (!appointment || appointment.type !== "VIDEO" || !isPaymentConfirmed(appointment.paymentStatus)) {
    return NextResponse.json({ error: "Paid video appointment not found." }, { status: 404 });
  }

  const doctorMatches =
    !!session.user.email &&
    appointment.doctor.email.toLowerCase() === session.user.email.toLowerCase();
  const isFamilyMember = appointment.familyProfileId
    ? !!await prisma.familyProfile.findFirst({
        where: { id: appointment.familyProfileId, memberUserId: session.user.id },
        select: { id: true },
      })
    : false;
  const caregiverCanManageAppointment = appointment.familyProfileId
    ? !!await getFamilyProfileAccess(session.user.id, appointment.familyProfileId, "appointments.manage")
    : false;
  const isPatient = appointment.familyProfileId
    ? isFamilyMember || (appointment.userId === session.user.id && caregiverCanManageAppointment)
    : appointment.userId === session.user.id;
  if (!isPatient && !doctorMatches) {
    return NextResponse.json({ error: "You are not a participant in this appointment." }, { status: 403 });
  }
  if (!appointment.scheduledAt) {
    return NextResponse.json({ error: "This booking has no scheduled date. Please contact support." }, { status: 409 });
  }

  const now = Date.now();
  const scheduledAt = appointment.scheduledAt.getTime();
  if (now < scheduledAt - 15 * 60 * 1000) {
    return NextResponse.json({ error: "The consultation room opens 15 minutes before your appointment." }, { status: 403 });
  }
  if (now > scheduledAt + 60 * 60 * 1000) {
    return NextResponse.json({ error: "The consultation window has ended. Please contact the clinic." }, { status: 410 });
  }

  const serverUrl = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!serverUrl || !apiKey || !apiSecret) {
    return NextResponse.json({ error: "Live video is not configured on this server yet." }, { status: 503 });
  }

  const role = isPatient ? "patient" : "doctor";
  const roomName = `carelink-${appointment.bookingId}`;
  const accessToken = new AccessToken(apiKey, apiSecret, {
    identity: `${role}-${session.user.id}`,
    name: role === "doctor" ? appointment.doctor.name : session.user.name || "Patient",
    ttl: "45m",
    metadata: JSON.stringify({ role, bookingId: appointment.bookingId }),
  });
  accessToken.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return NextResponse.json({
    token: await accessToken.toJwt(),
    serverUrl,
    role,
    doctor: appointment.doctor.name,
    scheduledAt: appointment.scheduledAt.toISOString(),
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
