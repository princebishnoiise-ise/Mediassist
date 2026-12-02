import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function twilioAuthorization() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID || "";
  const authToken = process.env.TWILIO_AUTH_TOKEN || "";
  if (!accountSid || !authToken || !process.env.TWILIO_VERIFY_SERVICE_SID) return null;
  return {
    accountSid,
    serviceSid: process.env.TWILIO_VERIFY_SERVICE_SID,
    authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
  };
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const config = twilioAuthorization();
  if (!config) {
    return NextResponse.json({ error: "Phone verification is not configured on this server." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid phone verification request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid phone verification request." }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  if (typeof value.phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(value.phone)) {
    return NextResponse.json({ error: "Enter a phone number in international format, such as +14155550123." }, { status: 400 });
  }

  const existing = await prisma.reminderPreference.findUnique({ where: { userId: session.user.id } });
  if (value.action === "send") {
    const recentRequestForNumber = await prisma.reminderPreference.findFirst({
      where: {
        smsPhone: value.phone,
        verificationSentAt: { gt: new Date(Date.now() - 60_000) },
      },
      select: { id: true },
    });
    if (
      (existing?.verificationSentAt && Date.now() - existing.verificationSentAt.getTime() < 60_000) ||
      recentRequestForNumber
    ) {
      return NextResponse.json({ error: "Wait one minute before requesting another verification code." }, { status: 429 });
    }
    const form = new URLSearchParams({ To: value.phone, Channel: "sms" });
    let response: Response;
    try {
      response = await fetch(
        `https://verify.twilio.com/v2/Services/${encodeURIComponent(config.serviceSid)}/Verifications`,
        {
          method: "POST",
          headers: {
            Authorization: config.authorization,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form,
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch (error) {
      console.error("Twilio phone verification request failed:", error);
      return NextResponse.json({ error: "The SMS verification service is unavailable. Try again later." }, { status: 502 });
    }
    if (!response.ok) {
      console.error("Twilio rejected a phone verification request with status:", response.status);
      return NextResponse.json({ error: "Could not send a verification code. Check the phone number and SMS provider setup." }, { status: 502 });
    }
    await prisma.reminderPreference.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        smsPhone: value.phone,
        verificationSentAt: new Date(),
      },
      update: {
        smsPhone: value.phone,
        smsPhoneVerifiedAt: null,
        verificationSentAt: new Date(),
        smsEnabled: false,
      },
    });
    return NextResponse.json({ sent: true });
  }

  if (value.action !== "verify" || typeof value.code !== "string" || !/^\d{4,10}$/.test(value.code)) {
    return NextResponse.json({ error: "Enter the verification code sent to your phone." }, { status: 400 });
  }
  if (!existing?.smsPhone || existing.smsPhone !== value.phone || !existing.verificationSentAt) {
    return NextResponse.json({ error: "Request a verification code for this number first." }, { status: 400 });
  }
  if (Date.now() - existing.verificationSentAt.getTime() > 10 * 60_000) {
    return NextResponse.json({ error: "The verification code expired. Request a new one." }, { status: 400 });
  }

  const form = new URLSearchParams({ To: value.phone, Code: value.code });
  let response: Response;
  try {
    response = await fetch(
      `https://verify.twilio.com/v2/Services/${encodeURIComponent(config.serviceSid)}/VerificationCheck`,
      {
        method: "POST",
        headers: {
          Authorization: config.authorization,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch (error) {
    console.error("Twilio phone verification check failed:", error);
    return NextResponse.json({ error: "The SMS verification service is unavailable. Try again later." }, { status: 502 });
  }
  if (!response.ok) {
    console.error("Twilio rejected a phone verification check with status:", response.status);
    return NextResponse.json({ error: "Could not verify this code. Try again or request a new one." }, { status: 502 });
  }
  const result = await response.json() as { status?: unknown };
  if (result.status !== "approved") {
    return NextResponse.json({ error: "That verification code is incorrect or expired." }, { status: 400 });
  }
  const preference = await prisma.reminderPreference.update({
    where: { userId: session.user.id },
    data: { smsPhoneVerifiedAt: new Date() },
    select: { smsPhone: true, smsPhoneVerifiedAt: true },
  });
  return NextResponse.json({ verified: true, preference });
}
