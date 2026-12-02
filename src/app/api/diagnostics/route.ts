import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { diagnosticPackages } from "@/lib/diagnostic-packages";
import { randomBytes } from "crypto";
import { CITIES } from "@/lib/cities";
import { getFamilyProfileAccess } from "@/lib/family-access";

const COLLECTION_TYPES = ["HOME", "CENTRE"] as const;
const TIME_SLOTS = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00"];

export async function GET() {
  return NextResponse.json({ packages: diagnosticPackages });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to request a test booking." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid booking details." }, { status: 400 });
  }

  const { packageId, collectionType, city, date, time, familyProfileId: familyProfileIdValue } = body as Record<string, unknown>;
  const selectedPackage = diagnosticPackages.find((item) => item.id === packageId);
  if (
    !selectedPackage ||
    typeof collectionType !== "string" ||
    !COLLECTION_TYPES.includes(collectionType as (typeof COLLECTION_TYPES)[number]) ||
    (collectionType === "HOME" && !selectedPackage.homeCollection) ||
    typeof city !== "string" ||
    !CITIES.includes(city) ||
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof time !== "string" ||
    (familyProfileIdValue !== undefined && typeof familyProfileIdValue !== "string") ||
    !TIME_SLOTS.includes(time)
  ) {
    return NextResponse.json({ error: "Please choose a valid package, location, date, and time." }, { status: 400 });
  }
  const familyProfileId = typeof familyProfileIdValue === "string" ? familyProfileIdValue : "";
  if (familyProfileId && !await getFamilyProfileAccess(session.user.id, familyProfileId, "appointments.manage")) {
    return NextResponse.json({ error: "Family profile not found or you cannot book tests for it." }, { status: 404 });
  }

  const scheduledAt = new Date(`${date}T${time}:00+05:30`);
  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  const dateIsReal =
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day;
  if (!dateIsReal || !Number.isFinite(scheduledAt.getTime()) || scheduledAt <= new Date()) {
    return NextResponse.json({ error: "Choose a future date and time." }, { status: 400 });
  }

  const booking = await prisma.diagnosticBooking.create({
    data: {
      bookingId: `DX-${randomBytes(5).toString("hex").toUpperCase()}`,
      userId: session.user.id,
      familyProfileId: familyProfileId || null,
      packageId: selectedPackage.id,
      packageName: selectedPackage.name,
      category: selectedPackage.category,
      price: selectedPackage.price,
      collectionType,
      location: city,
      scheduledAt,
    },
  });

  return NextResponse.json({ booking }, { status: 201 });
}
