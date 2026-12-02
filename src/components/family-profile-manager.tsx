"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSiteLanguage } from "@/lib/site-language";

type FamilyPermissions = {
  canManageProfile: boolean;
  canViewRecords: boolean;
  canManageRecords: boolean;
  canViewAppointments: boolean;
  canManageAppointments: boolean;
  canViewMedications: boolean;
  canManageMedications: boolean;
  canViewTimeline: boolean;
  canManageTimeline: boolean;
};

type FamilyProfile = {
  id: string;
  name: string;
  relationship: string;
  dateOfBirth: string | null;
  gender: string;
  bloodGroup: string;
  memberEmail: string | null;
  memberUserId: string | null;
  consentStatus: string;
  effectiveConsentStatus: string;
  guardianConfirmedAt: string | null;
  archivedAt: string | null;
  canManageProfile: boolean;
  canViewRecords: boolean;
  canManageRecords: boolean;
  canViewAppointments: boolean;
  canManageAppointments: boolean;
  canViewMedications: boolean;
  canManageMedications: boolean;
  canViewTimeline: boolean;
};

type Invitation = {
  id: string;
  name: string;
  relationship: string;
  caregiverName: string;
  requestedAt: string;
};

type MemberProfile = {
  id: string;
  name: string;
  relationship: string;
  dateOfBirth: string | null;
  gender: string;
  bloodGroup: string;
  consentStatus: string;
  owner: { name: string | null; email: string | null };
  permissions: FamilyPermissions;
};

const PERMISSION_ITEMS: { key: keyof FamilyPermissions; label: string }[] = [
  { key: "canManageProfile", label: "Edit my basic profile" },
  { key: "canViewRecords", label: "View and download my medical records" },
  { key: "canManageRecords", label: "Upload, delete, analyze, and share my records" },
  { key: "canViewAppointments", label: "View my appointments" },
  { key: "canManageAppointments", label: "Book appointments for me" },
  { key: "canViewMedications", label: "View my medication schedule and adherence" },
  { key: "canManageMedications", label: "Create or change schedules and record doses" },
  { key: "canViewTimeline", label: "View my health timeline" },
  { key: "canManageTimeline", label: "Create or manage appointments, checkups, and follow-ups" },
];

const EMPTY_PERMISSIONS: FamilyPermissions = {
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

const EMPTY_FORM = {
  name: "",
  relationship: "",
  dateOfBirth: "",
  memberEmail: "",
  gender: "",
  bloodGroup: "",
  guardianAttestation: false,
};

function isAdultDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const birthDate = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(birthDate.getTime())) return false;
  const today = new Date();
  let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
  if (
    today.getUTCMonth() < birthDate.getUTCMonth() ||
    (today.getUTCMonth() === birthDate.getUTCMonth() && today.getUTCDate() < birthDate.getUTCDate())
  ) age -= 1;
  return age >= 18;
}

function dateInputValue(value: string | null) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if (!response.ok) throw new Error(await responseError(response));
  return response.json() as Promise<T>;
}

export function FamilyProfileManager() {
  const { t } = useSiteLanguage();
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [memberProfiles, setMemberProfiles] = useState<MemberProfile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [permissions, setPermissions] = useState<Record<string, FamilyPermissions>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [managerData, invitationData] = await Promise.all([
      requestJson<{ profiles: FamilyProfile[]; memberProfiles: MemberProfile[] }>("/api/family-profiles"),
      requestJson<{ invitations: Invitation[] }>("/api/family-profiles/invitations"),
    ]);
    setProfiles(managerData.profiles);
    setMemberProfiles(managerData.memberProfiles);
    setInvitations(invitationData.invitations);
  }

  useEffect(() => {
    void load()
      .catch((loadError: unknown) => setError(t(loadError instanceof Error ? loadError.message : "Could not load family profiles.")))
      .finally(() => setLoading(false));
  }, []);

  async function createProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestJson("/api/family-profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setForm(EMPTY_FORM);
      await load();
      setNotice(t(isAdultDate(form.dateOfBirth)
        ? "Profile created. The adult member must sign in with the invited verified email and accept access."
        : "Guardian-managed profile created."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not create this profile."));
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(profile: FamilyProfile, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      name: formData.get("name"),
      relationship: formData.get("relationship"),
      gender: formData.get("gender"),
      bloodGroup: formData.get("bloodGroup"),
    };
    const canEditConsentDetails = !profile.memberUserId && profile.consentStatus !== "ACCEPTED";
    if (canEditConsentDetails) {
      payload.dateOfBirth = formData.get("dateOfBirth");
      payload.memberEmail = formData.get("memberEmail");
      payload.guardianAttestation = formData.get("guardianAttestation") === "on";
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await load();
      setNotice(t("Family profile updated."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not update this profile."));
    } finally {
      setBusy(false);
    }
  }

  async function archiveProfile(profile: FamilyProfile) {
    const archive = !profile.archivedAt;
    if (archive && !window.confirm(t("Archive this profile? Its medical history will remain stored and accessible only to authorized people."))) return;
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: archive }),
      });
      await load();
      setNotice(t(archive ? "Family profile archived." : "Family profile restored."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not update this profile."));
    } finally {
      setBusy(false);
    }
  }

  async function deleteProfile(profile: FamilyProfile) {
    if (!window.confirm(t("Delete this profile? This is only allowed when no health history or adult account is linked."))) return;
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}`, { method: "DELETE" });
      await load();
      setNotice(t("Empty family profile deleted."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not delete this profile."));
    } finally {
      setBusy(false);
    }
  }

  async function resendInvite(profile: FamilyProfile) {
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}/invite`, { method: "POST" });
      await load();
      setNotice(t("The invitation is ready. Ask the member to sign in with the invited verified email and open Family Health."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not prepare the invitation."));
    } finally {
      setBusy(false);
    }
  }

  async function answerInvitation(invitation: Invitation, action: "accept" | "decline") {
    setBusy(true);
    setError("");
    try {
      await requestJson("/api/family-profiles/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: invitation.id,
          action,
          ...(action === "accept" ? permissions[invitation.id] || EMPTY_PERMISSIONS : {}),
        }),
      });
      await load();
      setNotice(t(action === "accept"
        ? "Consent saved. You can revoke caregiver access at any time."
        : "Invitation declined. The caregiver cannot access this profile's health information."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not save your response."));
    } finally {
      setBusy(false);
    }
  }

  async function revokeConsent(profile: MemberProfile) {
    if (!window.confirm(t("Revoke this caregiver's access? They will lose access to this profile's records, appointments, medications, timeline, and related doctor shares."))) return;
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke" }),
      });
      await load();
      setNotice(t("Caregiver access revoked. Your profile remains available to you."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not revoke access."));
    } finally {
      setBusy(false);
    }
  }

  async function grantConsent(profile: MemberProfile) {
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "grant", ...(permissions[profile.id] || EMPTY_PERMISSIONS) }),
      });
      await load();
      setNotice(t("Caregiver access granted with the selected permissions."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not grant access."));
    } finally {
      setBusy(false);
    }
  }

  async function saveMemberProfile(profile: MemberProfile, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/family-profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("memberName"),
          gender: formData.get("memberGender"),
          bloodGroup: formData.get("memberBloodGroup"),
          dateOfBirth: formData.get("memberDateOfBirth"),
        }),
      });
      await load();
      setNotice(t("Your family profile was updated."));
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not update your profile."));
    } finally {
      setBusy(false);
    }
  }

  function setInvitationPermission(profileId: string, key: keyof FamilyPermissions, checked: boolean) {
    setPermissions((current) => ({
      ...current,
      [profileId]: { ...(current[profileId] || EMPTY_PERMISSIONS), [key]: checked },
    }));
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? (
        <p role="status" className="rounded-xl bg-white p-5 text-sm text-slate-600 shadow-card">{t("Loading family profiles…")}</p>
      ) : (
        <>
          {invitations.length > 0 && (
            <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-card">
              <h2 className="text-lg font-bold text-slate-900">{t("Family access invitations")}</h2>
              <p className="mt-1 text-sm text-slate-600">{t("Review each permission before granting a caregiver access to your health information.")}</p>
              <div className="mt-4 space-y-4">
                {invitations.map((invitation) => (
                  <article key={invitation.id} className="rounded-xl border border-slate-200 p-4">
                    <h3 className="font-semibold text-slate-900">{invitation.name} · {t("invited by")} {invitation.caregiverName}</h3>
                    <p className="mt-1 text-xs text-slate-500">{t("The invitation is matched to your verified account email. Nothing is shared until you accept.")}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {PERMISSION_ITEMS.map((item) => (
                        <label key={item.key} className="flex items-start gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={(permissions[invitation.id] || EMPTY_PERMISSIONS)[item.key]}
                            onChange={(event) => setInvitationPermission(invitation.id, item.key, event.target.checked)}
                          />
                          <span>{t(item.label)}</span>
                        </label>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button disabled={busy} onClick={() => void answerInvitation(invitation, "accept")} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("Accept selected access")}</button>
                      <button disabled={busy} onClick={() => void answerInvitation(invitation, "decline")} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">{t("Decline")}</button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t("Create a family profile")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {t("A caregiver-managed profile requires a legal-guardian confirmation. Adults must accept an invitation from their own verified account before any medical data can be linked.")}
            </p>
            <form onSubmit={createProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">{t("Name")}
                <input required maxLength={100} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">{t("Relationship")}
                <input required maxLength={60} value={form.relationship} onChange={(event) => setForm((current) => ({ ...current, relationship: event.target.value }))} placeholder={t("For example, parent or child")} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">{t("Date of birth")}
                <input required type="date" max={new Date().toISOString().slice(0, 10)} value={form.dateOfBirth} onChange={(event) => setForm((current) => ({ ...current, dateOfBirth: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
              </label>
              {!isAdultDate(form.dateOfBirth) && (
                <>
                  <label className="text-sm font-medium text-slate-700">{t("Gender (optional)")}
                    <input maxLength={40} value={form.gender} onChange={(event) => setForm((current) => ({ ...current, gender: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
                  </label>
                  <label className="text-sm font-medium text-slate-700">{t("Blood group (optional)")}
                    <input maxLength={12} value={form.bloodGroup} onChange={(event) => setForm((current) => ({ ...current, bloodGroup: event.target.value }))} placeholder={t("For example, O+")} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
                  </label>
                </>
              )}
              {isAdultDate(form.dateOfBirth) ? (
                <label className="text-sm font-medium text-slate-700">{t("Adult member's email")}
                  <input required type="email" value={form.memberEmail} onChange={(event) => setForm((current) => ({ ...current, memberEmail: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
                </label>
              ) : (
                <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 sm:col-span-2">
                  <input required type="checkbox" checked={form.guardianAttestation} onChange={(event) => setForm((current) => ({ ...current, guardianAttestation: event.target.checked }))} />
                  <span>{t("I confirm I am legally authorized to manage this minor's health profile.")}</span>
                </label>
              )}
              <button disabled={busy} className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">
                {busy ? t("Saving…") : t("Create profile")}
              </button>
            </form>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t("Profiles I manage")}</h2>
            {profiles.length === 0 && <p className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-card">{t("No family profiles yet.")}</p>}
            {profiles.map((profile) => {
              const status = profile.effectiveConsentStatus;
              const isAdult = isAdultDate(dateInputValue(profile.dateOfBirth));
              const canEditConsentDetails = !profile.memberUserId && profile.consentStatus !== "ACCEPTED";
              const canManageBasic = profile.memberUserId
                ? profile.consentStatus === "ACCEPTED" && profile.canManageProfile
                : profile.consentStatus !== "ACCEPTED";
              return (
                <article key={profile.id} className="rounded-2xl bg-white p-5 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">{profile.name} <span className="font-normal text-slate-500">· {t(profile.relationship)}</span></h3>
                      <p className="mt-1 text-sm text-slate-600">{t("Consent status:")} <strong>{t(status.replaceAll("_", " "))}</strong>{profile.archivedAt ? ` · ${t("archived")}` : ""}</p>
                      {profile.memberEmail && <p className="mt-1 text-xs text-slate-500">{t("Invitation email:")} {profile.memberEmail}</p>}
                    </div>
                    {profile.consentStatus === "PENDING" && (
                      <p className="max-w-sm text-xs leading-5 text-blue-800">{t("Ask the adult member to sign in with this verified email and open Family Health. No health data is accessible until they accept.")}</p>
                    )}
                    {profile.memberUserId && ["REVOKED", "DECLINED"].includes(profile.consentStatus) && profile.memberEmail && (
                      <button type="button" disabled={busy} onClick={() => void resendInvite(profile)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{t("Request consent again")}</button>
                    )}
                    <button type="button" disabled={busy} onClick={() => void archiveProfile(profile)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
                      {t(profile.archivedAt ? "Restore profile" : "Archive profile")}
                    </button>
                  </div>

                  {canManageBasic && (
                    <form onSubmit={(event) => void saveProfile(profile, event)} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                      <label className="text-xs font-medium text-slate-700">{t("Name")}
                        <input name="name" required maxLength={100} defaultValue={profile.name} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <label className="text-xs font-medium text-slate-700">{t("Relationship")}
                        <input name="relationship" required maxLength={60} defaultValue={profile.relationship} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <label className="text-xs font-medium text-slate-700">{t("Gender")}
                        <input name="gender" maxLength={40} defaultValue={profile.gender} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <label className="text-xs font-medium text-slate-700">{t("Blood group")}
                        <input name="bloodGroup" maxLength={12} defaultValue={profile.bloodGroup} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      {canEditConsentDetails && (
                        <>
                          <label className="text-xs font-medium text-slate-700">{t("Date of birth")}
                            <input name="dateOfBirth" required type="date" max={new Date().toISOString().slice(0, 10)} defaultValue={dateInputValue(profile.dateOfBirth)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                          </label>
                          {isAdult ? (
                            <label className="text-xs font-medium text-slate-700">{t("Adult member's email")}
                              <input name="memberEmail" required type="email" defaultValue={profile.memberEmail || ""} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                            </label>
                          ) : (
                            <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
                              <input name="guardianAttestation" required type="checkbox" />
                              <span>{t("I confirm I am legally authorized to manage this minor's health profile.")}</span>
                            </label>
                          )}
                        </>
                      )}
                      <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <button disabled={busy} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{t("Save profile details")}</button>
                        {!profile.memberUserId && (
                          <button type="button" disabled={busy} onClick={() => void deleteProfile(profile)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">{t("Delete if empty")}</button>
                        )}
                        {!profile.memberUserId && (status === "DECLINED" || status === "REVOKED" || status === "ADULT_CONSENT_REQUIRED") && profile.memberEmail && (
                          <button type="button" disabled={busy} onClick={() => void resendInvite(profile)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{t("Request adult consent again")}</button>
                        )}
                      </div>
                    </form>
                  )}
                  {!canManageBasic && (
                    <p className="mt-3 text-xs text-slate-600">{t("The adult member has not granted permission to edit their basic profile.")}</p>
                  )}
                </article>
              );
            })}
          </section>

          {memberProfiles.length > 0 && (
            <section className="rounded-2xl border border-sky-200 bg-white p-5 shadow-card">
              <h2 className="text-lg font-bold text-slate-900">{t("My profile managed by a caregiver")}</h2>
              <div className="mt-3 space-y-3">
                {memberProfiles.map((profile) => (
                  <article key={profile.id} className="rounded-xl border border-slate-200 p-4">
                    <h3 className="font-semibold text-slate-900">{profile.name} · {t("caregiver")} {profile.owner.name || profile.owner.email || t("MediAssist user")}</h3>
                    <p className="mt-1 text-xs text-slate-600">{t("You can continue to access your own profile. Caregiver access:")} {t(profile.consentStatus.replaceAll("_", " "))}.</p>
                    <form onSubmit={(event) => void saveMemberProfile(profile, event)} className="mt-3 grid gap-2 sm:grid-cols-2">
                      <label className="text-xs font-medium text-slate-700">{t("Name")}
                        <input name="memberName" required maxLength={100} defaultValue={profile.name} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <label className="text-xs font-medium text-slate-700">{t("Date of birth")}
                        <input name="memberDateOfBirth" required type="date" defaultValue={dateInputValue(profile.dateOfBirth)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <label className="text-xs font-medium text-slate-700">{t("Gender")}
                        <input name="memberGender" maxLength={40} defaultValue={profile.gender} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <label className="text-xs font-medium text-slate-700">{t("Blood group")}
                        <input name="memberBloodGroup" maxLength={12} defaultValue={profile.bloodGroup} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <button disabled={busy} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 sm:col-span-2">{t("Save my profile details")}</button>
                    </form>
                    <ul className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
                      {PERMISSION_ITEMS.map((item) => (
                        <li key={item.key}>{t(profile.permissions[item.key] ? "Allowed: " : "Not allowed: ")}{t(item.label)}</li>
                      ))}
                    </ul>
                    {profile.consentStatus === "ACCEPTED" && (
                      <button disabled={busy} onClick={() => void revokeConsent(profile)} className="mt-3 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">{t("Revoke caregiver access")}</button>
                    )}
                    {profile.consentStatus === "REVOKED" && (
                      <div className="mt-3">
                        <p className="text-sm font-semibold text-slate-800">{t("Choose new permissions before granting access again")}</p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {PERMISSION_ITEMS.map((item) => (
                            <label key={item.key} className="flex items-start gap-2 text-xs text-slate-700">
                              <input type="checkbox" checked={(permissions[profile.id] || EMPTY_PERMISSIONS)[item.key]} onChange={(event) => setInvitationPermission(profile.id, item.key, event.target.checked)} />
                              <span>{t(item.label)}</span>
                            </label>
                          ))}
                        </div>
                        <button disabled={busy} onClick={() => void grantConsent(profile)} className="mt-3 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{t("Grant selected access")}</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
