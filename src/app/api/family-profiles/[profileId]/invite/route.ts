import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdultOnDate } from "@/lib/family-access";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ profileId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { profileId } = await params;
  const profile = await prisma.familyProfile.findFirst({
    where: { id: profileId, ownerUserId: session.user.id },
  });
  if (!profile) {
    return NextResponse.json({ error: "Family profile not found." }, { status: 404 });
  }
  if (!isAdultOnDate(profile.dateOfBirth) || !profile.memberEmail || profile.memberUserId && profile.consentStatus === "ACCEPTED") {
    return NextResponse.json({ error: "This profile is not ready for an adult consent invitation." }, { status: 400 });
  }
  if (!["PENDING", "DECLINED", "REVOKED", "GUARDIAN_MANAGED"].includes(profile.consentStatus)) {
    return NextResponse.json({ error: "This profile cannot be invited in its current state." }, { status: 409 });
  }

  await prisma.familyProfile.update({
    where: { id: profile.id },
    data: {
      consentStatus: "PENDING",
      guardianConfirmedAt: null,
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
  return NextResponse.json({ invited: true });
}
