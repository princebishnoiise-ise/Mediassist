import { prisma } from "@/lib/prisma";

export type FamilyProfilePermission =
  | "profile.manage"
  | "records.view"
  | "records.manage"
  | "appointments.view"
  | "appointments.manage"
  | "medications.view"
  | "medications.manage"
  | "timeline.view"
  | "timeline.manage";

export type FamilyProfileAccessRecord = {
  id: string;
  ownerUserId: string;
  memberUserId: string | null;
  dateOfBirth: Date | null;
  consentStatus: string;
  guardianConfirmedAt: Date | null;
  canManageProfile: boolean;
  canViewRecords: boolean;
  canManageRecords: boolean;
  canViewAppointments: boolean;
  canManageAppointments: boolean;
  canViewMedications: boolean;
  canManageMedications: boolean;
  canViewTimeline: boolean;
  canManageTimeline: boolean;
  archivedAt: Date | null;
};

export function isAdultOnDate(dateOfBirth: Date | null, now = new Date()) {
  if (!dateOfBirth || !Number.isFinite(dateOfBirth.getTime())) return false;
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (now.getUTCMonth() === dateOfBirth.getUTCMonth() && now.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 18;
}

function isManagePermission(permission: FamilyProfilePermission) {
  return permission.endsWith(".manage") && permission !== "profile.manage";
}

export function canAccessFamilyProfile(
  profile: FamilyProfileAccessRecord,
  userId: string,
  permission: FamilyProfilePermission,
  now = new Date(),
) {
  if (profile.memberUserId === userId) return true;
  if (profile.ownerUserId !== userId) return false;
  if (profile.archivedAt && isManagePermission(permission)) return false;

  if (
    permission === "profile.manage" &&
    !profile.memberUserId &&
    ["REVIEW_REQUIRED", "PENDING", "DECLINED", "REVOKED", "GUARDIAN_MANAGED"].includes(profile.consentStatus)
  ) {
    return true;
  }
  if (
    profile.consentStatus === "GUARDIAN_MANAGED" &&
    profile.guardianConfirmedAt &&
    !isAdultOnDate(profile.dateOfBirth, now)
  ) {
    return true;
  }
  if (profile.consentStatus !== "ACCEPTED" || !profile.memberUserId || !isAdultOnDate(profile.dateOfBirth, now)) {
    return false;
  }

  switch (permission) {
    case "profile.manage":
      return profile.canManageProfile;
    case "records.view":
      return profile.canViewRecords || profile.canManageRecords;
    case "records.manage":
      return profile.canManageRecords;
    case "appointments.view":
      return profile.canViewAppointments || profile.canManageAppointments;
    case "appointments.manage":
      return profile.canManageAppointments;
    case "medications.view":
      return profile.canViewMedications || profile.canManageMedications;
    case "medications.manage":
      return profile.canManageMedications;
    case "timeline.view":
      return profile.canViewTimeline || profile.canManageTimeline;
    case "timeline.manage":
      return profile.canManageTimeline;
  }
}

export async function getFamilyProfileAccess(
  userId: string,
  profileId: string,
  permission: FamilyProfilePermission,
) {
  const profile = await prisma.familyProfile.findUnique({ where: { id: profileId } });
  if (!profile || !canAccessFamilyProfile(profile, userId, permission)) return null;
  return profile;
}

export function parseDateOfBirth(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return null;
  if (parsed > new Date()) return null;
  return parsed;
}

export function ageAtDateOfBirth(dateOfBirth: Date, now = new Date()) {
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (now.getUTCMonth() === dateOfBirth.getUTCMonth() && now.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}
