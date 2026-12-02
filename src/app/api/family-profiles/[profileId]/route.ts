import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessFamilyProfile, isAdultOnDate, parseDateOfBirth } from "@/lib/family-access";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PATCH(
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
    return NextResponse.json({ error: "Invalid family profile update." }, { status: 400 });
  }
  if (!isRecord(body)) {
    return NextResponse.json({ error: "Invalid family profile update." }, { status: 400 });
  }
  const { profileId } = await params;
  const profile = await prisma.familyProfile.findUnique({ where: { id: profileId } });
  if (!profile || (profile.ownerUserId !== session.user.id && profile.memberUserId !== session.user.id)) {
    return NextResponse.json({ error: "Family profile not found." }, { status: 404 });
  }

  if (typeof body.archived === "boolean") {
    if (profile.ownerUserId !== session.user.id) {
      return NextResponse.json({ error: "Only the profile manager can archive this family profile." }, { status: 403 });
    }
    const updated = await prisma.familyProfile.update({
      where: { id: profileId },
      data: { archivedAt: body.archived ? new Date() : null },
    });
    return NextResponse.json({ profile: updated }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const name = body.name;
  const relationship = body.relationship;
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const bloodGroup = typeof body.bloodGroup === "string" ? body.bloodGroup.trim() : "";
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    (relationship !== undefined && (typeof relationship !== "string" || !relationship.trim() || relationship.trim().length > 60)) ||
    gender.length > 40 ||
    bloodGroup.length > 12
  ) {
    return NextResponse.json({ error: "Enter a valid name, relationship, gender, and blood group." }, { status: 400 });
  }

  const isMember = profile.memberUserId === session.user.id;
  const updateData: Prisma.FamilyProfileUpdateInput = { name: name.trim() };
  if (isMember) {
    updateData.gender = gender;
    updateData.bloodGroup = bloodGroup;
    if (body.memberEmail !== undefined || body.relationship !== undefined) {
      return NextResponse.json({ error: "Only the profile manager can change these invitation details." }, { status: 403 });
    }
    if (body.dateOfBirth !== undefined) {
      const dateOfBirth = parseDateOfBirth(body.dateOfBirth);
      if (!dateOfBirth || !isAdultOnDate(dateOfBirth)) {
        return NextResponse.json({ error: "A linked adult member must keep a valid adult date of birth." }, { status: 400 });
      }
      updateData.dateOfBirth = dateOfBirth;
    }
  } else {
    if (!canAccessFamilyProfile(profile, session.user.id, "profile.manage")) {
      return NextResponse.json({ error: "You do not have permission to manage this family profile." }, { status: 403 });
    }
    if (typeof relationship === "string") updateData.relationship = relationship.trim();
    updateData.gender = profile.memberUserId ? gender : profile.consentStatus === "GUARDIAN_MANAGED" ? gender : "";
    updateData.bloodGroup = profile.memberUserId ? bloodGroup : profile.consentStatus === "GUARDIAN_MANAGED" ? bloodGroup : "";

    if (body.dateOfBirth !== undefined || body.memberEmail !== undefined) {
      if (profile.memberUserId) {
        return NextResponse.json({ error: "A linked adult member must update their own invitation details." }, { status: 403 });
      }
      const dateOfBirth = parseDateOfBirth(body.dateOfBirth);
      const memberEmailValue = typeof body.memberEmail === "string" ? body.memberEmail.trim().toLowerCase() : "";
      const adult = dateOfBirth ? isAdultOnDate(dateOfBirth) : false;
      const guardianAttestation = body.guardianAttestation === true;
      if (!dateOfBirth || (adult && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberEmailValue)) || (!adult && !guardianAttestation)) {
        return NextResponse.json({
          error: adult
            ? "A valid email is required to invite an adult family member."
            : "Confirm that you are the member's legal guardian.",
        }, { status: 400 });
      }
      const currentUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { email: true },
      });
      if (adult && currentUser?.email?.toLowerCase() === memberEmailValue) {
        return NextResponse.json({ error: "Use your own account profile instead of adding yourself as a family member." }, { status: 400 });
      }
      updateData.dateOfBirth = dateOfBirth;
      if (adult) {
        updateData.gender = "";
        updateData.bloodGroup = "";
      }
      updateData.memberEmail = adult ? memberEmailValue : null;
      updateData.consentStatus = adult ? "PENDING" : "GUARDIAN_MANAGED";
      updateData.guardianConfirmedAt = adult ? null : new Date();
      updateData.consentGrantedAt = null;
      updateData.consentRevokedAt = null;
      updateData.canManageProfile = false;
      updateData.canViewRecords = false;
      updateData.canManageRecords = false;
      updateData.canViewAppointments = false;
      updateData.canManageAppointments = false;
      updateData.canViewMedications = false;
      updateData.canManageMedications = false;
      updateData.canViewTimeline = false;
      updateData.canManageTimeline = false;
    }
  }

  const updated = await prisma.familyProfile.update({ where: { id: profileId }, data: updateData });
  return NextResponse.json({ profile: updated }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(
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
    select: { id: true, memberUserId: true },
  });
  if (!profile) {
    return NextResponse.json({ error: "Family profile not found." }, { status: 404 });
  }
  if (profile.memberUserId) {
    return NextResponse.json({ error: "A linked adult profile cannot be deleted by its caregiver. Revoke or archive access instead." }, { status: 409 });
  }
  const [records, appointments, receipts, diagnostics, schedules, tasks, reminders] = await Promise.all([
    prisma.healthRecord.count({ where: { familyProfileId: profileId } }),
    prisma.appointment.count({ where: { familyProfileId: profileId } }),
    prisma.paymentReceipt.count({ where: { familyProfileId: profileId } }),
    prisma.diagnosticBooking.count({ where: { familyProfileId: profileId } }),
    prisma.medicationSchedule.count({ where: { familyProfileId: profileId } }),
    prisma.careTask.count({ where: { familyProfileId: profileId } }),
    prisma.reminderDelivery.count({ where: { familyProfileId: profileId } }),
  ]);
  if (records || appointments || receipts || diagnostics || schedules || tasks || reminders) {
    return NextResponse.json({ error: "This profile has linked health history. Archive it to preserve the member's records." }, { status: 409 });
  }
  await prisma.familyProfile.delete({ where: { id: profileId } });
  return NextResponse.json({ ok: true });
}
