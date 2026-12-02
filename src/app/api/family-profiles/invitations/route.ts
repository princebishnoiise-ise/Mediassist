import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdultOnDate } from "@/lib/family-access";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, emailVerified: true },
  });
  if (!user?.email || !user.emailVerified) {
    return NextResponse.json({ invitations: [] }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const pending = await prisma.familyProfile.findMany({
    where: { consentStatus: "PENDING", memberEmail: { not: null } },
    include: { owner: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const invitations = pending
    .filter((profile) => profile.memberEmail?.toLowerCase() === user.email?.toLowerCase())
    .filter((profile) => isAdultOnDate(profile.dateOfBirth))
    .map((profile) => ({
      id: profile.id,
      name: profile.name,
      relationship: profile.relationship,
      caregiverName: profile.owner.name || "A MediAssist family member",
      requestedAt: profile.updatedAt,
    }));
  return NextResponse.json({ invitations }, { headers: { "Cache-Control": "private, no-store" } });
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
    return NextResponse.json({ error: "Invalid consent response." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid consent response." }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  if (
    typeof value.profileId !== "string" ||
    (value.action !== "accept" && value.action !== "decline")
  ) {
    return NextResponse.json({ error: "Choose an invitation and accept or decline it." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, emailVerified: true },
  });
  if (!user?.email || !user.emailVerified) {
    return NextResponse.json({ error: "Verify your account email before responding to a family invitation." }, { status: 403 });
  }
  const profile = await prisma.familyProfile.findUnique({
    where: { id: value.profileId },
    select: {
      id: true,
      ownerUserId: true,
      memberUserId: true,
      memberEmail: true,
      dateOfBirth: true,
      consentStatus: true,
    },
  });
  if (
    !profile ||
    profile.ownerUserId === session.user.id ||
    profile.consentStatus !== "PENDING" ||
    profile.memberEmail?.toLowerCase() !== user.email.toLowerCase() ||
    !isAdultOnDate(profile.dateOfBirth) ||
    (profile.memberUserId && profile.memberUserId !== session.user.id)
  ) {
    return NextResponse.json({ error: "This family invitation is unavailable." }, { status: 404 });
  }

  const permissionFields = [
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
  if (
    value.action === "accept" &&
    permissionFields.some((field) => typeof value[field] !== "boolean")
  ) {
    return NextResponse.json({ error: "Choose the permissions you want to grant before accepting." }, { status: 400 });
  }

  const permissions = value.action === "accept"
    ? {
        canManageProfile: value.canManageProfile === true,
        canViewRecords: value.canViewRecords === true || value.canManageRecords === true,
        canManageRecords: value.canManageRecords === true,
        canViewAppointments: value.canViewAppointments === true || value.canManageAppointments === true,
        canManageAppointments: value.canManageAppointments === true,
        canViewMedications: value.canViewMedications === true || value.canManageMedications === true,
        canManageMedications: value.canManageMedications === true,
        canViewTimeline: value.canViewTimeline === true || value.canManageTimeline === true,
        canManageTimeline: value.canManageTimeline === true,
      }
    : {
        canManageProfile: false,
        canViewRecords: false,
        canManageRecords: false,
        canViewAppointments: false,
        canManageAppointments: false,
        canViewMedications: false,
        canManageMedications: false,
        canViewTimeline: false,
        canManageTimeline: false,
      };
  const result = await prisma.familyProfile.updateMany({
    where: {
      id: profile.id,
      consentStatus: "PENDING",
      memberEmail: profile.memberEmail,
      memberUserId: profile.memberUserId,
    },
    data: {
      ...permissions,
      consentStatus: value.action === "accept" ? "ACCEPTED" : "DECLINED",
      memberUserId: value.action === "accept" ? session.user.id : profile.memberUserId,
      memberEmail: value.action === "accept" ? null : profile.memberEmail,
      consentGrantedAt: value.action === "accept" ? new Date() : null,
      consentRevokedAt: null,
    },
  });
  if (!result.count) {
    return NextResponse.json({ error: "This family invitation has already been answered." }, { status: 409 });
  }
  return NextResponse.json({ status: value.action === "accept" ? "ACCEPTED" : "DECLINED" });
}
