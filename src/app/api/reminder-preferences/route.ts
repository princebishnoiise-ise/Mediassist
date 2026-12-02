import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidTimeZone } from "@/lib/reminder-time";

function providerStatus() {
  return {
    emailConfigured: !!(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
    smsVerificationConfigured: !!(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_VERIFY_SERVICE_SID
    ),
    smsDeliveryConfigured: !!(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_MESSAGING_SERVICE_SID)
    ),
  };
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [user, preference] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, emailVerified: true },
    }),
    prisma.reminderPreference.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id },
      update: {},
    }),
  ]);
  return NextResponse.json({
    preference,
    email: user?.email || null,
    emailVerified: !!user?.emailVerified,
    providers: providerStatus(),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid reminder preferences." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid reminder preferences." }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  if (
    typeof value.timezone !== "string" ||
    !isValidTimeZone(value.timezone) ||
    typeof value.emailEnabled !== "boolean" ||
    typeof value.smsEnabled !== "boolean" ||
    typeof value.browserEnabled !== "boolean"
  ) {
    return NextResponse.json({ error: "Choose a valid timezone and notification preferences." }, { status: 400 });
  }

  const [user, existing] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, emailVerified: true },
    }),
    prisma.reminderPreference.findUnique({ where: { userId: session.user.id } }),
  ]);
  if (value.emailEnabled && (!user?.email || !user.emailVerified)) {
    return NextResponse.json({ error: "Verify an email address on your account before enabling email reminders." }, { status: 400 });
  }
  const providers = providerStatus();
  if (value.emailEnabled && !providers.emailConfigured) {
    return NextResponse.json({ error: "Email delivery is not configured on this server yet." }, { status: 503 });
  }
  if (value.smsEnabled && (!existing?.smsPhone || !existing.smsPhoneVerifiedAt)) {
    return NextResponse.json({ error: "Verify a phone number before enabling SMS reminders." }, { status: 400 });
  }
  if (value.smsEnabled && !providers.smsDeliveryConfigured) {
    return NextResponse.json({ error: "SMS delivery is not configured on this server yet." }, { status: 503 });
  }

  const preference = await prisma.reminderPreference.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      timezone: value.timezone,
      emailEnabled: value.emailEnabled,
      smsEnabled: value.smsEnabled,
      browserEnabled: value.browserEnabled,
    },
    update: {
      timezone: value.timezone,
      emailEnabled: value.emailEnabled,
      smsEnabled: value.smsEnabled,
      browserEnabled: value.browserEnabled,
    },
  });
  return NextResponse.json({ preference }, { headers: { "Cache-Control": "private, no-store" } });
}
