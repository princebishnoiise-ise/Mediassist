import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PERMISSION_FIELDS = [
  "canManageProfile",
  "canViewRecords",
  "canManageRecords",
  "canViewAppointments",
  "canManageAppointments",
  "canViewMedications",
  "canManageMedications",
  "canViewTimeline",
  "canManageTimeline",
] as const;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ profileId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid consent request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid consent request." }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  const { profileId } = await params;
  const profile = await prisma.familyProfile.findFirst({
    where: { id: profileId, memberUserId: session.user.id },
    select: { id: true, ownerUserId: true },
  });
  if (!profile) {
    return NextResponse.json({ error: "Family profile not found." }, { status: 404 });
  }
  if (value.action !== "revoke" && value.action !== "grant") {
    return NextResponse.json({ error: "Choose whether to grant or revoke caregiver access." }, { status: 400 });
  }
  if (
    value.action === "grant" &&
    PERMISSION_FIELDS.some((field) => typeof value[field] !== "boolean")
  ) {
    return NextResponse.json({ error: "Choose the permissions you want to grant." }, { status: 400 });
  }

  if (value.action === "grant") {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { emailVerified: true },
    });
    if (!user?.emailVerified) {
      return NextResponse.json({ error: "Verify your account email before granting caregiver access." }, { status: 403 });
    }
    const result = await prisma.familyProfile.updateMany({
      where: { id: profile.id, memberUserId: session.user.id, consentStatus: "REVOKED" },
      data: {
        canManageProfile: value.canManageProfile === true,
        canViewRecords: value.canViewRecords === true || value.canManageRecords === true,
        canManageRecords: value.canManageRecords === true,
        canViewAppointments: value.canViewAppointments === true || value.canManageAppointments === true,
        canManageAppointments: value.canManageAppointments === true,
        canViewMedications: value.canViewMedications === true || value.canManageMedications === true,
        canManageMedications: value.canManageMedications === true,
        canViewTimeline: value.canViewTimeline === true || value.canManageTimeline === true,
        canManageTimeline: value.canManageTimeline === true,
        consentStatus: "ACCEPTED",
        consentGrantedAt: new Date(),
        consentRevokedAt: null,
      },
    });
    if (!result.count) {
      return NextResponse.json({ error: "Caregiver access is not currently revoked." }, { status: 409 });
    }
    return NextResponse.json({ granted: true });
  }

  const revokedAt = new Date();
  const resultCount = await prisma.$transaction(async (transaction) => {
    const result = await transaction.familyProfile.updateMany({
      where: { id: profile.id, memberUserId: session.user.id, consentStatus: "ACCEPTED" },
      data: {
        consentStatus: "REVOKED",
        consentRevokedAt: revokedAt,
        memberEmail: null,
        canManageProfile: false,
        canViewRecords: false,
        canManageRecords: false,
        canViewAppointments: false,
        canManageAppointments: false,
        canViewMedications: false,
        canManageMedications: false,
        canViewTimeline: false,
        canManageTimeline: false,
      },
    });
    if (!result.count) return 0;
    await transaction.healthRecordShare.updateMany({
      where: {
        revokedAt: null,
        record: { familyProfileId: profile.id },
        appointment: { userId: profile.ownerUserId, familyProfileId: profile.id },
      },
      data: { revokedAt },
    });
    return result.count;
  });
  if (!resultCount) {
    return NextResponse.json({ error: "Active family consent not found." }, { status: 404 });
  }
  return NextResponse.json({ revoked: true });
}
