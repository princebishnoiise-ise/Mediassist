import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptHealthRecord } from "@/lib/health-record-encryption";
import { getFamilyProfileAccess } from "@/lib/family-access";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_CATEGORIES = ["TEST_REPORT", "LAB_REPORT", "SCAN", "PRESCRIPTION", "MEDICAL_DOCUMENT", "OTHER"];

function detectSupportedMimeType(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return "image/jpeg";
  return null;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profileId = new URL(request.url).searchParams.get("profileId") || "";
  if (profileId && !await getFamilyProfileAccess(session.user.id, profileId, "records.view")) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }
  const records = await prisma.healthRecord.findMany({
    where: profileId
      ? { familyProfileId: profileId }
      : { userId: session.user.id, familyProfileId: null },
    select: {
      id: true,
      title: true,
      category: true,
      originalName: true,
      mimeType: true,
      fileSize: true,
      createdAt: true,
      recordDate: true,
      doctorName: true,
      familyProfile: { select: { id: true, name: true, relationship: true } },
      shares: {
        where: { revokedAt: null },
        select: {
          id: true,
          appointment: {
            select: {
              id: true,
              bookingId: true,
              doctor: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ records }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to store a health record." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }
  const file = form.get("file");
  const title = form.get("title");
  const category = form.get("category");
  const recordDateValue = form.get("recordDate");
  const doctorNameValue = form.get("doctorName");
  const familyProfileIdValue = form.get("familyProfileId");
  if (
    !(file instanceof File) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 120 ||
    typeof category !== "string" ||
    !ALLOWED_CATEGORIES.includes(category)
  ) {
    return NextResponse.json({ error: "Choose a title, record type, and supported file." }, { status: 400 });
  }
  if (
    (recordDateValue !== null && typeof recordDateValue !== "string") ||
    (doctorNameValue !== null && typeof doctorNameValue !== "string") ||
    (familyProfileIdValue !== null && typeof familyProfileIdValue !== "string")
  ) {
    return NextResponse.json({ error: "Invalid record details." }, { status: 400 });
  }
  let recordDate: Date | null = null;
  if (typeof recordDateValue === "string" && recordDateValue) {
    const parsedDate = new Date(`${recordDateValue}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(recordDateValue) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== recordDateValue
    ) {
      return NextResponse.json({ error: "Enter a valid document date." }, { status: 400 });
    }
    recordDate = parsedDate;
  }
  const doctorName = typeof doctorNameValue === "string" ? doctorNameValue.trim() : "";
  if (doctorName.length > 120) {
    return NextResponse.json({ error: "Doctor or clinic name must be 120 characters or fewer." }, { status: 400 });
  }
  const familyProfileId = typeof familyProfileIdValue === "string" ? familyProfileIdValue : "";
  if (familyProfileId) {
    const familyProfile = await getFamilyProfileAccess(session.user.id, familyProfileId, "records.manage");
    if (!familyProfile) {
      return NextResponse.json({ error: "Family profile not found or you cannot manage its records." }, { status: 404 });
    }
  }
  if (!file.size || file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Files must be between 1 byte and 10 MB." }, { status: 413 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = detectSupportedMimeType(bytes);
  if (!mimeType) {
    return NextResponse.json({ error: "Only valid PDF, PNG, and JPEG records are supported." }, { status: 415 });
  }

  let encrypted;
  try {
    encrypted = encryptHealthRecord(bytes);
  } catch (error) {
    console.error("Health record encryption is unavailable:", error);
    return NextResponse.json({ error: "Health record storage is not configured on this server." }, { status: 503 });
  }

  const record = await prisma.healthRecord.create({
    data: {
      userId: session.user.id,
      title: title.trim(),
      category,
      originalName: file.name.replace(/[\\/]/g, "_").slice(0, 200) || "health-record",
      mimeType,
      fileSize: file.size,
      recordDate,
      doctorName: doctorName || null,
      familyProfileId: familyProfileId || null,
      encryptedData: encrypted.encryptedData,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
    },
    select: { id: true, title: true, category: true, createdAt: true, recordDate: true },
  });

  return NextResponse.json({ record }, { status: 201 });
}
