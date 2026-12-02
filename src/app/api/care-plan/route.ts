import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidTimeZone, localDateTimeToUtc, isValidLocalDate } from "@/lib/reminder-time";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profileId = new URL(request.url).searchParams.get("profileId") || "";
  if (profileId && !await getFamilyProfileAccess(session.user.id, profileId, "timeline.view")) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }
  const tasks = await prisma.careTask.findMany({
    where: profileId
      ? { familyProfileId: profileId }
      : { userId: session.user.id, familyProfileId: null },
    orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ tasks }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to save follow-up tasks." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid task details." }, { status: 400 });
  }
  const { title, details, dueAt, source } = body as Record<string, unknown>;
  const timezone = (body as Record<string, unknown>).timezone;
  const familyProfileIdValue = (body as Record<string, unknown>).familyProfileId;
  if (familyProfileIdValue !== undefined && typeof familyProfileIdValue !== "string") {
    return NextResponse.json({ error: "Invalid family profile." }, { status: 400 });
  }
  const familyProfileId = typeof familyProfileIdValue === "string" ? familyProfileIdValue : "";
  if (familyProfileId && !await getFamilyProfileAccess(session.user.id, familyProfileId, "timeline.manage")) {
    return NextResponse.json({ error: "Family profile not found or you cannot manage its follow-up tasks." }, { status: 404 });
  }
  let dueDate: Date | null = null;
  if (typeof dueAt === "string" && dueAt) {
    const dueAtParts = dueAt.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/);
    if (dueAtParts && typeof timezone === "string" && isValidTimeZone(timezone)) {
      dueDate = localDateTimeToUtc(dueAtParts[1], dueAtParts[2], timezone);
    } else if (isValidLocalDate(dueAt)) {
      const selectedTimezone = typeof timezone === "string" && isValidTimeZone(timezone) ? timezone : "Asia/Kolkata";
      dueDate = localDateTimeToUtc(dueAt, "09:00", selectedTimezone);
    } else if (/^\d{4}-\d{2}-\d{2}T/.test(dueAt)) {
      const parsed = new Date(dueAt);
      dueDate = Number.isFinite(parsed.getTime()) ? parsed : null;
    }
  }
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 120 ||
    (details !== undefined && (typeof details !== "string" || details.length > 1000)) ||
    (source !== undefined && source !== "CLINICIAN" && source !== "PATIENT") ||
    (dueAt && (!dueDate || !Number.isFinite(dueDate.getTime()))) ||
    (timezone !== undefined && (typeof timezone !== "string" || !isValidTimeZone(timezone)))
  ) {
    return NextResponse.json({ error: "Please provide a valid task title, details, and due date." }, { status: 400 });
  }

  const task = await prisma.careTask.create({
    data: {
      userId: session.user.id,
      familyProfileId: familyProfileId || null,
      title: title.trim(),
      details: typeof details === "string" ? details.trim() : "",
      source: source === "CLINICIAN" ? "CLINICIAN" : "PATIENT",
      dueAt: dueDate,
    },
  });
  return NextResponse.json({ task }, { status: 201 });
}
