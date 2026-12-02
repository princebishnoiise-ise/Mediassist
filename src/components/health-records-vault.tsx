"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Download, FileText, Search, Trash2, Upload } from "lucide-react";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";

type FamilyProfile = {
  id: string;
  name: string;
  relationship: string;
  canManage?: boolean;
};

type HealthRecord = {
  id: string;
  title: string;
  category: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  recordDate: string | null;
  doctorName: string | null;
  familyProfile: FamilyProfile | null;
  shares: {
    id: string;
    appointment: { id: string; bookingId: string; doctor: { name: string } };
  }[];
};

type AppointmentOption = {
  id: string;
  bookingId: string;
  doctor: { name: string };
};

const CATEGORY_LABELS: Record<string, string> = {
  TEST_REPORT: "Test report",
  LAB_REPORT: "Laboratory report",
  SCAN: "Scan or imaging",
  PRESCRIPTION: "Prescription",
  MEDICAL_DOCUMENT: "Medical document",
  OTHER: "Other",
};

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

export function HealthRecordsVault() {
  const { language, t } = useSiteLanguage();
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentOption[]>([]);
  const [familyProfiles, setFamilyProfiles] = useState<FamilyProfile[]>([]);
  const [shareTargets, setShareTargets] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("TEST_REPORT");
  const [recordDate, setRecordDate] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [doctorFilter, setDoctorFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingRecordId, setDeletingRecordId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedProfileIdRef = useRef("");

  async function loadRecords(profileId = selectedProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/health-records${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { records: HealthRecord[] };
    if (profileId === selectedProfileIdRef.current) setRecords(data.records);
  }

  async function loadAppointments(profileId = selectedProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/bookings${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { appointments: AppointmentOption[] };
    if (profileId === selectedProfileIdRef.current) setAppointments(data.appointments);
  }

  async function loadFamilyProfiles() {
    const response = await fetch("/api/family-profiles?permission=records.view", { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { profiles: FamilyProfile[] };
    setFamilyProfiles(data.profiles);
  }

  useEffect(() => {
    void Promise.all([loadRecords(""), loadAppointments(""), loadFamilyProfiles()])
      .catch((loadError: unknown) => setError(t(loadError instanceof Error ? loadError.message : "Could not load your records.")))
      .finally(() => setLoading(false));
  }, []);

  const selectedProfile = familyProfiles.find((profile) => profile.id === selectedProfileId);
  const canManageSelectedProfile = !selectedProfileId || !!selectedProfile?.canManage;

  async function changeProfile(profileId: string) {
    selectedProfileIdRef.current = profileId;
    setSelectedProfileId(profileId);
    setRecords([]);
    setAppointments([]);
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadRecords(profileId), loadAppointments(profileId)]);
    } catch (loadError) {
      if (selectedProfileIdRef.current === profileId) {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load this profile's records."));
      }
    } finally {
      if (selectedProfileIdRef.current === profileId) setLoading(false);
    }
  }

  const doctorNames = useMemo(
    () => [...new Set(records.map((record) => record.doctorName).filter((name): name is string => !!name))].sort(),
    [records],
  );

  const filteredRecords = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      const recordDay = (record.recordDate || record.createdAt).slice(0, 10);
      const searchableText = [
        record.title,
        record.originalName,
        record.doctorName || "",
        record.familyProfile?.name || "",
        CATEGORY_LABELS[record.category] || record.category,
      ].join(" ").toLocaleLowerCase();
      return (
        (!normalizedSearch || searchableText.includes(normalizedSearch)) &&
        (categoryFilter === "ALL" || record.category === categoryFilter) &&
        (doctorFilter === "ALL" || record.doctorName === doctorFilter) &&
        (!dateFrom || recordDay >= dateFrom) &&
        (!dateTo || recordDay <= dateTo)
      );
    });
  }, [records, search, categoryFilter, doctorFilter, dateFrom, dateTo]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError(t("Choose a PDF, PNG, or JPEG file."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError(t("Choose a file smaller than 10 MB."));
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData();
    form.set("title", title);
    form.set("category", category);
    form.set("recordDate", recordDate);
    form.set("doctorName", doctorName);
    form.set("familyProfileId", selectedProfileId);
    form.set("file", file);
    try {
      const response = await fetch("/api/health-records", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      setTitle("");
      setRecordDate("");
      setDoctorName("");
      setSelectedFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      try {
        await loadRecords(selectedProfileId);
        setNotice(t("Record encrypted and saved to your private account."));
      } catch (refreshError) {
        console.error("The record was saved, but the health-record list could not be refreshed:", refreshError);
        setError(t("Your record was saved, but the list could not refresh. Reload this page to see it."));
      }
    } catch (uploadError) {
      setError(t(uploadError instanceof Error ? uploadError.message : "Could not upload this record."));
    } finally {
      setBusy(false);
    }
  }

  async function shareRecord(record: HealthRecord) {
    const appointmentId = shareTargets[record.id];
    if (!appointmentId) return;
    setError("");
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(record.id)}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadRecords(selectedProfileId);
      setNotice(t("Record shared with the doctor for this appointment."));
    } catch (shareError) {
      setError(t(shareError instanceof Error ? shareError.message : "Could not share this record."));
    }
  }

  async function revokeShare(record: HealthRecord, appointmentId: string) {
    setError("");
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(record.id)}/share`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadRecords(selectedProfileId);
      setNotice(t("Doctor access to this record was revoked."));
    } catch (shareError) {
      setError(t(shareError instanceof Error ? shareError.message : "Could not revoke this share."));
    }
  }

  async function deleteRecord(record: HealthRecord) {
    if (!window.confirm(t("Permanently delete this record and revoke all doctor shares?"))) return;
    setDeletingRecordId(record.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response));
      setRecords((current) => current.filter((item) => item.id !== record.id));
      setNotice(t("Record deleted and its active shares removed."));
    } catch (deleteError) {
      setError(t(deleteError instanceof Error ? deleteError.message : "Could not delete this record."));
    } finally {
      setDeletingRecordId("");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="space-y-4">
        <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-card sm:grid-cols-2 xl:grid-cols-3">
          <label className="relative block text-xs font-medium text-slate-600 sm:col-span-2 xl:col-span-1">
            {t("Search records")}
            <Search className="absolute left-3 top-8 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
              placeholder={t("Name, doctor, family member…")}
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            {t("Document type")}
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="ALL">{t("All types")}</option>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            {t("Doctor or clinic")}
            <select value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="ALL">{t("All doctors")}</option>
              {doctorNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            {t("Patient profile")}
            <select disabled={busy} value={selectedProfileId} onChange={(event) => void changeProfile(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-50">
              <option value="">{t("My health")}</option>
              {familyProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name} ({t(profile.relationship)})</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            {t("From date")}
            <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-medium text-slate-600">
            {t("To date")}
            <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
        </div>

        {loading && <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-card">{t("Loading your records…")}</p>}
        {!loading && records.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-card">
            {t("No records uploaded yet. Add a prescription, report, scan, or medical document to get started.")}
          </p>
        )}
        {!loading && records.length > 0 && filteredRecords.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-card">{t("No records match these search filters.")}</p>
        )}
        {filteredRecords.map((record) => (
          <article key={record.id} className="rounded-2xl bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800"><FileText className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold text-slate-900">{record.title}</h2>
                <p className="truncate text-xs text-slate-500">{t(CATEGORY_LABELS[record.category] || record.category)} · {record.originalName}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {t("Document date:")} {new Intl.DateTimeFormat(getSiteLocale(language), { dateStyle: "medium" }).format(new Date(record.recordDate || record.createdAt))}
                  {" · "}{Math.max(1, Math.round(record.fileSize / 1024))} KB
                </p>
                {(record.doctorName || record.familyProfile) && (
                  <p className="mt-1 text-xs text-slate-600">
                    {record.doctorName && <>{t("Doctor/clinic:")} {record.doctorName}</>}
                    {record.doctorName && record.familyProfile && " · "}
                    {record.familyProfile && <>{t("For:")} {record.familyProfile.name} ({t(record.familyProfile.relationship)})</>}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                <a
                  href={`/api/health-records/${encodeURIComponent(record.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                >
                  {t("Preview")}
                </a>
                <a
                  href={`/api/health-records/${encodeURIComponent(record.id)}?download=1`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> {t("Download")}
                </a>
                {canManageSelectedProfile && <button
                  type="button"
                  disabled={deletingRecordId === record.id}
                  onClick={() => void deleteRecord(record)}
                  aria-label={`${t("Delete")} ${record.title}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {deletingRecordId === record.id ? t("Deleting…") : t("Delete")}
                </button>}
                {canManageSelectedProfile && <details className="relative">
                  <summary className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">{t("Share")}</summary>
                  <div className="absolute right-0 z-10 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    {appointments.length === 0 ? (
                      <p className="text-xs text-slate-500">{t("Book an appointment first to share this record with its doctor.")}</p>
                    ) : (
                      <>
                        <label className="block text-xs font-medium text-slate-700">
                          {t("Share with a doctor for an appointment")}
                          <select
                            value={shareTargets[record.id] || ""}
                            onChange={(event) => setShareTargets((current) => ({ ...current, [record.id]: event.target.value }))}
                            className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2"
                          >
                            <option value="">{t("Choose appointment")}</option>
                            {appointments.map((appointment) => (
                              <option key={appointment.id} value={appointment.id}>
                                {appointment.doctor.name} · {appointment.bookingId}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          disabled={!shareTargets[record.id]}
                          onClick={() => void shareRecord(record)}
                          className="mt-2 w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {t("Share selected record")}
                        </button>
                        {record.shares.map((share) => (
                          <div key={share.id} className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <p className="text-[11px] text-slate-600">{t("Shared with")} {share.appointment.doctor.name}</p>
                            <button
                              type="button"
                              onClick={() => void revokeShare(record, share.appointment.id)}
                              className="text-[11px] font-semibold text-rose-700"
                            >
                              {t("Revoke")}
                            </button>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </details>}
              </div>
            </div>
          </article>
        ))}
      </section>

      <aside className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-card">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t("Add a health record")}</h2>
          <form onSubmit={upload} className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              {t("Record name")}
              <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" placeholder={t("e.g. Blood test — October")} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t("Document type")}
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                {Object.entries(CATEGORY_LABELS).filter(([value]) => value !== "TEST_REPORT").map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                <option value="TEST_REPORT">{t("Test report (legacy)")}</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t("Document date")}
              <input type="date" value={recordDate} onChange={(event) => setRecordDate(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t("Doctor or clinic (optional)")}
              <input maxLength={120} value={doctorName} onChange={(event) => setDoctorName(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" placeholder={t("Name on the report")} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t("Patient profile")}
              <select disabled={busy} value={selectedProfileId} onChange={(event) => void changeProfile(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-50">
                <option value="">{t("My health")}</option>
                {familyProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name} ({t(profile.relationship)})</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t("File (PDF, PNG, or JPEG; max 10 MB)")}
              <input
                ref={fileInputRef}
                required
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(event) => {
                  setSelectedFileName(event.currentTarget.files?.[0]?.name || "");
                  setError("");
                }}
                className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:font-semibold file:text-teal-800"
              />
              {selectedFileName && <span role="status" className="mt-1 block truncate text-xs text-slate-500">{t("Selected:")} {selectedFileName}</span>}
            </label>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
            <button disabled={busy || !canManageSelectedProfile} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              <Upload className="h-4 w-4" /> {busy ? t("Encrypting and uploading…") : t("Save record")}
            </button>
          </form>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            {t("Records are encrypted before storage. Caregiver access requires the selected family member's permission; records are shared with doctors only when authorized.")}
          </p>
        </div>

        {selectedProfileId && !canManageSelectedProfile && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">{t("You have view-only access to this profile's records. Uploading, deleting, analyzing, and sharing require additional permission.")}</p>
        )}
      </aside>
    </div>
  );
}
