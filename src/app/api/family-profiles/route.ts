import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ageAtDateOfBirth,
  canAccessFamilyProfile,
  FamilyProfilePermission,
  isAdultOnDate,
  parseDateOfBirth,
} from "@/lib/family-access";

const PERMISSIONS: FamilyProfilePermission[] = [
  "profile.manage",
  "records.view",
  "records.manage",
  "appointments.view",
  "appointments.manage",
  "medications.view",
  "medications.manage",
  "timeline.view",
  "timeline.manage",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function effectiveConsentStatus(profile: { consentStatus: string; dateOfBirth: Date | null }) {
  if (profile.consentStatus === "GUARDIAN_MANAGED" && isAdultOnDate(profile.dateOfBirth)) {
    return "ADULT_CONSENT_REQUIRED";
  }
  return profile.consentStatus;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const permissionValue = new URL(request.url).searchParams.get("permission");
  if (permissionValue) {
    if (!PERMISSIONS.includes(permissionValue as FamilyProfilePermission)) {
      return NextResponse.json({ error: "Invalid family profile permission." }, { status: 400 });
    }
    const managePermission = permissionValue.endsWith(".view")
      ? `${permissionValue.slice(0, -".view".length)}.manage` as FamilyProfilePermission
      : permissionValue as FamilyProfilePermission;
    const profiles = await prisma.familyProfile.findMany({
      where: {
        OR: [
          { ownerUserId: session.user.id },
          { memberUserId: session.user.id },
        ],
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({
      profiles: profiles
        .filter((profile) => canAccessFamilyProfile(profile, session.user.id, permissionValue as FamilyProfilePermission))
        .map((profile) => ({
          id: profile.id,
          name: profile.name,
          relationship: profile.relationship,
          isMember: profile.memberUserId === session.user.id,
          archived: !!profile.archivedAt,
          canManage: canAccessFamilyProfile(profile, session.user.id, managePermission),
        })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const [profiles, memberProfiles] = await Promise.all([
    prisma.familyProfile.findMany({
      where: { ownerUserId: session.user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.familyProfile.findMany({
      where: { memberUserId: session.user.id },
      include: { owner: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return NextResponse.json({
    profiles: profiles.map((profile) => {
      const canViewBasicDetails =
        !profile.memberUserId ||
        (profile.consentStatus === "ACCEPTED" && profile.canManageProfile);
      return {
        ...profile,
        memberUserId: profile.memberUserId ? "linked" : null,
        memberEmail: profile.memberUserId ? null : profile.memberEmail,
        dateOfBirth: canViewBasicDetails ? profile.dateOfBirth : null,
        gender: canViewBasicDetails ? profile.gender : "",
        bloodGroup: canViewBasicDetails ? profile.bloodGroup : "",
        effectiveConsentStatus: effectiveConsentStatus(profile),
      };
    }),
    memberProfiles: memberProfiles.map((profile) => ({
      id: profile.id,
      name: profile.name,
      relationship: profile.relationship,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
      bloodGroup: profile.bloodGroup,
      consentStatus: profile.consentStatus,
      owner: profile.owner,
      permissions: {
        canManageProfile: profile.canManageProfile,
        canViewRecords: profile.canViewRecords,
        canManageRecords: profile.canManageRecords,
        canViewAppointments: profile.canViewAppointments,
        canManageAppointments: profile.canManageAppointments,
        canViewMedications: profile.canViewMedications,
        canManageMedications: profile.canManageMedications,
        canViewTimeline: profile.canViewTimeline,
        canManageTimeline: profile.canManageTimeline,
      },
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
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
    return NextResponse.json({ error: "Invalid family profile request." }, { status: 400 });
  }
  if (!isRecord(body)) {
    return NextResponse.json({ error: "Invalid family profile request." }, { status: 400 });
  }

  const name = body.name;
  const relationship = body.relationship;
  const dateOfBirth = parseDateOfBirth(body.dateOfBirth);
  const guardianAttestation = body.guardianAttestation === true;
  const memberEmailValue = typeof body.memberEmail === "string" ? body.memberEmail.trim().toLowerCase() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const bloodGroup = typeof body.bloodGroup === "string" ? body.bloodGroup.trim() : "";
  const adult = dateOfBirth ? isAdultOnDate(dateOfBirth) : false;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberEmailValue);

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    typeof relationship !== "string" ||
    !relationship.trim() ||
    relationship.trim().length > 60 ||
    !dateOfBirth ||
    gender.length > 40 ||
    bloodGroup.length > 12 ||
    (adult && !emailValid) ||
    (!adult && !guardianAttestation)
  ) {
    return NextResponse.json({
      error: adult
        ? "Enter the member's name, relationship, valid date of birth, and email for their adult consent invitation."
        : "Enter the member's details and confirm that you are their legal guardian.",
    }, { status: 400 });
  }
  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true },
  });
  if (adult && currentUser?.email?.toLowerCase() === memberEmailValue) {
    return NextResponse.json({ error: "Use your own account profile instead of adding yourself as a family member." }, { status: 400 });
  }
  const ownedCount = await prisma.familyProfile.count({ where: { ownerUserId: session.user.id } });
  if (ownedCount >= 25) {
    return NextResponse.json({ error: "You can manage up to 25 family profiles." }, { status: 400 });
  }

  const profile = await prisma.familyProfile.create({
    data: {
      ownerUserId: session.user.id,
      name: name.trim(),
      relationship: relationship.trim(),
      dateOfBirth,
      gender: adult ? "" : gender,
      bloodGroup: adult ? "" : bloodGroup,
      memberEmail: adult ? memberEmailValue : null,
      consentStatus: adult ? "PENDING" : "GUARDIAN_MANAGED",
      guardianConfirmedAt: adult ? null : new Date(),
    },
  });
  return NextResponse.json({
    profile: { ...profile, effectiveConsentStatus: effectiveConsentStatus(profile) },
  }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
