"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FileText, Upload } from "lucide-react";
import { FamilyProfileSelector } from "@/components/family-profile-selector";
import {
  MedicalReportAnalysis,
  ResultRangeStatus,
} from "@/lib/medical-report-analysis";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";

type RecordOption = {
  id: string;
  title: string;
  category: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  recordDate: string | null;
  doctorName: string | null;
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

type SavedAnalysis = {
  id: string;
  createdAt: string;
  analysis: MedicalReportAnalysis;
};

const SUPPORTED_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg"];

const RANGE_LABELS: Record<ResultRangeStatus, string> = {
  LOW: "Below the report's range",
  HIGH: "Above the report's range",
  WITHIN_RANGE: "Within the report's range",
  LAB_FLAGGED: "Flagged on the report",
  NO_REFERENCE_RANGE: "No range printed",
  UNCERTAIN: "Could not compare reliably",
};

function rangeClass(status: ResultRangeStatus) {
  if (status === "LOW" || status === "HIGH" || status === "LAB_FLAGGED") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  if (status === "WITHIN_RANGE") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  return "border-amber-200 bg-amber-50 text-amber-900";
}

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

export function MedicalReportAnalyzer() {
  const { language, t } = useSiteLanguage();
  const [records, setRecords] = useState<RecordOption[]>([]);
  const [appointments, setAppointments] = useState<AppointmentOption[]>([]);
  const [selectedRecordId, setSelectedRecordId] = useState("");
  const [familyProfileId, setFamilyProfileId] = useState("");
  const [canManageProfile, setCanManageProfile] = useState(true);
  const [shareAppointmentId, setShareAppointmentId] = useState("");
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([]);
  const [analysis, setAnalysis] = useState<MedicalReportAnalysis | null>(null);
  const [consent, setConsent] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadBusy, setUploadBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const selectedProfileIdRef = useRef("");

  const reportRecords = useMemo(
    () => records.filter((record) => SUPPORTED_MIME_TYPES.includes(record.mimeType)),
    [records],
  );
  const selectedRecord = reportRecords.find((record) => record.id === selectedRecordId) || null;

  async function loadRecords(profileId = familyProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/health-records${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { records: RecordOption[] };
    if (profileId === selectedProfileIdRef.current) setRecords(data.records);
    return data.records;
  }

  async function loadAppointments(profileId = familyProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/bookings${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { appointments: AppointmentOption[] };
    if (profileId === selectedProfileIdRef.current) setAppointments(data.appointments);
  }

  useEffect(() => {
    void Promise.all([
      loadRecords().then((loadedRecords) => {
        const firstReport = loadedRecords.find((record) => SUPPORTED_MIME_TYPES.includes(record.mimeType));
        if (firstReport) setSelectedRecordId(firstReport.id);
      }).catch((loadError: unknown) => {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load reports."));
      }),
      loadAppointments().catch((loadError: unknown) => {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load appointments for sharing."));
      }),
    ])
      .finally(() => setLoading(false));
  }, []);

  async function changeProfile(profileId: string, canManage: boolean) {
    selectedProfileIdRef.current = profileId;
    setFamilyProfileId(profileId);
    setCanManageProfile(canManage);
    setRecords([]);
    setAppointments([]);
    setSelectedRecordId("");
    setAnalysis(null);
    setSavedAnalyses([]);
    setShareAppointmentId("");
    setLoading(true);
    setError("");
    try {
      const [loadedRecords] = await Promise.all([
        loadRecords(profileId),
        loadAppointments(profileId),
      ]);
      if (selectedProfileIdRef.current !== profileId) return;
      const firstReport = loadedRecords.find((record) => SUPPORTED_MIME_TYPES.includes(record.mimeType));
      if (firstReport) setSelectedRecordId(firstReport.id);
    } catch (loadError) {
      if (selectedProfileIdRef.current === profileId) {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load this profile's reports."));
      }
    } finally {
      if (selectedProfileIdRef.current === profileId) setLoading(false);
    }
  }

  useEffect(() => {
    setAnalysis(null);
    setSavedAnalyses([]);
    setConsent(false);
    if (!selectedRecordId) return;
    const controller = new AbortController();
    void fetch(`/api/health-records/${encodeURIComponent(selectedRecordId)}/analyses`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        const data = (await response.json()) as { analyses: SavedAnalysis[] };
        setSavedAnalyses(data.analyses);
      })
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) {
          setError(t(loadError instanceof Error ? loadError.message : "Could not load saved analyses."));
        }
      });
    return () => controller.abort();
  }, [selectedRecordId]);

  async function uploadReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = uploadInputRef.current?.files?.[0];
    if (!file) {
      setError(t("Choose a PDF, PNG, or JPEG report."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError(t("Choose a report smaller than 10 MB."));
      return;
    }
    if (
      !SUPPORTED_MIME_TYPES.includes(file.type) &&
      !/\.(pdf|png|jpe?g)$/i.test(file.name)
    ) {
      setError(t("Choose a PDF, PNG, or JPEG report."));
      return;
    }
    setUploadBusy(true);
    setError("");
    setNotice("");
    const form = new FormData();
    form.set("title", uploadTitle.trim() || file.name);
    form.set("category", "TEST_REPORT");
    form.set("familyProfileId", familyProfileId);
    form.set("file", file);
    let savedRecordId = "";
    try {
      const response = await fetch("/api/health-records", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      const data = (await response.json()) as { record: { id: string } };
      savedRecordId = data.record.id;
      setUploadTitle("");
      if (uploadInputRef.current) uploadInputRef.current.value = "";
      await loadRecords(familyProfileId);
      setSelectedRecordId(data.record.id);
      setNotice(t("Report encrypted and added to your Health Records Vault."));
    } catch (uploadError) {
      if (savedRecordId) {
        console.error("The report was saved, but the analyzer list could not be refreshed:", uploadError);
        setSelectedRecordId(savedRecordId);
        setError(t("Your report was saved, but the list could not refresh. Reload this page to select it."));
      } else {
        setError(t(uploadError instanceof Error ? uploadError.message : "Could not upload this report."));
      }
    } finally {
      setUploadBusy(false);
    }
  }

  async function analyzeReport() {
    if (!selectedRecordId || !consent) return;
    const reportId = selectedRecordId;
    setAnalyzing(true);
    setError("");
    setNotice("");
    setAnalysis(null);
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(reportId)}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: true, language }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const data = (await response.json()) as { analysis: MedicalReportAnalysis };
      if (selectedRecordId === reportId) setAnalysis(data.analysis);
    } catch (analysisError) {
      setError(t(analysisError instanceof Error ? analysisError.message : "Could not analyze this report."));
    } finally {
      setAnalyzing(false);
    }
  }

  async function saveAnalysis() {
    if (!selectedRecordId || !analysis) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(selectedRecordId)}/analyses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const data = (await response.json()) as { saved: { id: string; createdAt: string } };
      setSavedAnalyses((current) => [{ ...data.saved, analysis }, ...current]);
      setNotice(t("Analysis saved encrypted with this report in your vault."));
    } catch (saveError) {
      setError(t(saveError instanceof Error ? saveError.message : "Could not save this analysis."));
    } finally {
      setSaving(false);
    }
  }

  async function shareReport() {
    if (!selectedRecord || !shareAppointmentId) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(selectedRecord.id)}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: shareAppointmentId }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadRecords();
      setNotice(t("The original report was shared with the doctor for this appointment."));
    } catch (shareError) {
      setError(t(shareError instanceof Error ? shareError.message : "Could not share this report."));
    }
  }

  async function revokeShare(appointmentId: string) {
    if (!selectedRecord) return;
    setError("");
    try {
      const response = await fetch(`/api/health-records/${encodeURIComponent(selectedRecord.id)}/share`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadRecords();
      setNotice(t("Doctor access to the original report was revoked."));
    } catch (shareError) {
      setError(t(shareError instanceof Error ? shareError.message : "Could not revoke report access."));
    }
  }

  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-white p-6 shadow-card">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">{t("AI-assisted education")}</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">{t("Medical Report Analyzer")}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {t("Review text and laboratory values extracted from your report, with explanations grounded in the ranges printed by that laboratory.")}
        </p>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-5 text-amber-900">
          {t("This is general educational information, not a diagnosis or medical advice. OCR and AI may be wrong. Abnormal values alone do not confirm a disease. Discuss the complete report with a qualified doctor.")}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-5">
          <FamilyProfileSelector
            permission="records.view"
            value={familyProfileId}
            onChange={(profileId, canManage) => void changeProfile(profileId, !!canManage)}
            label={t("Review reports for")}
            disabled={uploadBusy || analyzing}
          />
          <div className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t("Choose a medical report")}</h2>
            {loading ? (
              <p className="mt-3 text-sm text-slate-500">{t("Loading your private records…")}</p>
            ) : reportRecords.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">{t("No PDF or image reports found yet. Upload one here or add it from your vault.")}</p>
            ) : (
              <label className="mt-3 block text-sm font-medium text-slate-700">
                {t("Saved report")}
                <select
                  value={selectedRecordId}
                  disabled={analyzing}
                  onChange={(event) => {
                    setSelectedRecordId(event.target.value);
                    setShareAppointmentId("");
                    setError("");
                    setNotice("");
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"
                >
                  {reportRecords.map((record) => (
                    <option key={record.id} value={record.id}>
                      {record.title} · {record.originalName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedRecord && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
                <div className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
                  <FileText className="h-4 w-4 shrink-0 text-teal-700" />
                  <span className="truncate">{selectedRecord.originalName} · {Math.max(1, Math.round(selectedRecord.fileSize / 1024))} KB</span>
                </div>
                <a
                  href={`/api/health-records/${encodeURIComponent(selectedRecord.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                >
                  {t("Preview original")}
                </a>
              </div>
            )}
            {canManageProfile && <form onSubmit={uploadReport} className="mt-4 rounded-xl border border-dashed border-slate-300 p-4">
              <h3 className="text-sm font-semibold text-slate-800">{t("Or upload a new report")}</h3>
              <label className="mt-2 block text-xs font-medium text-slate-600">
                Optional record name
                <input
                  value={uploadTitle}
                  onChange={(event) => setUploadTitle(event.target.value)}
                  maxLength={120}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  placeholder={t("Defaults to the file name")}
                />
              </label>
              <label className="mt-2 block text-xs font-medium text-slate-600">
                {t("PDF, PNG, or JPEG · max 10 MB")}
                <input
                  ref={uploadInputRef}
                  required
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  className="mt-1 block w-full text-sm"
                />
              </label>
              <button disabled={uploadBusy} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                <Upload className="h-4 w-4" /> {uploadBusy ? t("Encrypting report…") : t("Save report to vault")}
              </button>
            </form>}

            {selectedRecord && (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                    className="mt-1 h-4 w-4 accent-teal-700"
                  />
                  <span>
                    {t("I consent to sending this selected report to Google Gemini for AI processing. The report is decrypted on the server for this request; it is not sent from browser code. Review Google’s applicable data-handling terms before continuing.")}
                  </span>
                </label>
                <button
                  type="button"
                  disabled={!canManageProfile || !consent || analyzing}
                  onClick={() => void analyzeReport()}
                  className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {analyzing ? t("Extracting and explaining report…") : t("Analyze selected report")}
                </button>
              </div>
            )}
          </div>

          {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
          {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

          {analysis && (
            <section className="space-y-4 rounded-2xl bg-white p-5 shadow-card" aria-live="polite">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{t("Report explanation")}</h2>
                  <p className="mt-1 text-sm text-slate-600">{t("Document type detected:")} {analysis.reportType || t("Not clear")}</p>
                </div>
                {canManageProfile && <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveAnalysis()}
                  className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? t("Saving securely…") : t("Save analysis")}
                </button>}
              </div>

              {analysis.urgentInstruction && (
                <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
                  <h3 className="font-bold">{t("Urgent notice in the report")}</h3>
                  <p className="mt-1">{analysis.urgentInstruction}</p>
                  <p className="mt-2">
                    {t("Contact the doctor or laboratory that issued the report promptly. If you have severe symptoms, seek emergency help now; call 112 in India or your local emergency number.")}
                  </p>
                </div>
              )}

              <div className="rounded-xl bg-teal-50 p-4">
                <h3 className="font-semibold text-teal-950">{t("In simple language")}</h3>
                <p className="mt-1 text-sm leading-6 text-teal-950">{analysis.summary || t("No summary was returned.")}</p>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{t("Extracted test results")}</h3>
                  <p className="text-xs text-slate-500">{t("Comparison uses only reference ranges printed on this report.")}</p>
                </div>
                {analysis.results.length === 0 ? (
                  <p className="mt-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                    {t("No laboratory values could be confidently extracted. This does not mean the report is normal; review the original document or ask your doctor.")}
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {analysis.results.map((result, index) => (
                      <article key={`${result.testName}-${index}`} className={`rounded-xl border p-4 ${rangeClass(result.rangeStatus)}`}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h4 className="font-semibold">{result.testName}</h4>
                          <span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold">{t(RANGE_LABELS[result.rangeStatus])}</span>
                        </div>
                        <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                          <div><dt className="text-xs opacity-75">{t("Value")}</dt><dd className="font-semibold">{result.value || t("Not clearly read")} {result.unit}</dd></div>
                          <div><dt className="text-xs opacity-75">{t("Laboratory reference range")}</dt><dd>{result.referenceRange || t("Not visible or not provided")}</dd></div>
                          <div><dt className="text-xs opacity-75">{t("Extraction confidence")}</dt><dd>{t(result.confidence.toLowerCase())}</dd></div>
                        </dl>
                        {result.labFlag && <p className="mt-2 text-xs">{t("Flag printed by laboratory:")} {result.labFlag}</p>}
                        {result.extractionNote && <p className="mt-2 text-xs">{t("Extraction note:")} {result.extractionNote}</p>}
                        <p className="mt-3 border-t border-current/10 pt-3 text-sm leading-5">{result.explanation}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {analysis.terms.length > 0 && (
                <div>
                  <h3 className="font-semibold text-slate-900">{t("Medical terms")}</h3>
                  <dl className="mt-2 space-y-2">
                    {analysis.terms.map((item, index) => (
                      <div key={`${item.term}-${index}`} className="rounded-lg bg-slate-50 p-3 text-sm">
                        <dt className="font-medium text-slate-900">{item.term}</dt>
                        <dd className="mt-1 leading-5 text-slate-600">{item.explanation}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {(analysis.missingInformation.length > 0 || analysis.uncertainties.length > 0) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <h3 className="font-semibold">{t("Information to verify")}</h3>
                  {analysis.missingInformation.length > 0 && (
                    <div className="mt-2">
                      <p className="font-medium">{t("Missing or unreadable:")}</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5">{analysis.missingInformation.map((item, index) => <li key={index}>{item}</li>)}</ul>
                    </div>
                  )}
                  {analysis.uncertainties.length > 0 && (
                    <div className="mt-2">
                      <p className="font-medium">{t("OCR uncertainties:")}</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5">{analysis.uncertainties.map((item, index) => <li key={index}>{item}</li>)}</ul>
                    </div>
                  )}
                </div>
              )}

              {analysis.extractedText && (
                <details className="rounded-xl border border-slate-200 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-700">{t("View extracted text")}</summary>
                  <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">{analysis.extractedText}</pre>
                </details>
              )}

              <p className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-600">
                {t("AI-generated educational explanation only—not a diagnosis, medical advice, or confirmed medical finding. Reference ranges vary by laboratory and person. An out-of-range value alone does not establish a disease. Do not start, stop, or change medicines based on this analysis; discuss the complete report with a qualified doctor.")}
              </p>
            </section>
          )}

          {savedAnalyses.length > 0 && (
            <section className="rounded-2xl bg-white p-5 shadow-card">
              <h2 className="font-bold text-slate-900">{t("Saved analyses for this report")}</h2>
              <div className="mt-3 space-y-2">
                {savedAnalyses.map((saved) => (
                  <div key={saved.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                    <p className="text-sm text-slate-600">
                      {new Intl.DateTimeFormat(getSiteLocale(language), { dateStyle: "medium", timeStyle: "short" }).format(new Date(saved.createdAt))}
                    </p>
                    <button
                      type="button"
                      onClick={() => setAnalysis(saved.analysis)}
                      className="text-sm font-semibold text-teal-800 underline"
                    >
                      {t("View saved analysis")}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>

        <aside className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-card">
          <h2 className="text-lg font-bold text-slate-900">{t("Share the original report")}</h2>
          {!selectedRecord ? (
            <p className="text-sm text-slate-600">{t("Choose a report first. You can share it with a doctor linked to one of your appointments.")}</p>
          ) : (
            <>
              <p className="text-sm text-slate-600">{t(canManageProfile ? "The original encrypted document is shared only after you choose an appointment." : "You can view this report but do not have permission to share it.")}</p>
              {canManageProfile && appointments.length > 0 ? (
                <>
                  <label className="block text-sm font-medium text-slate-700">
                    {t("Appointment doctor")}
                    <select
                      value={shareAppointmentId}
                      onChange={(event) => setShareAppointmentId(event.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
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
                    disabled={!shareAppointmentId}
                    onClick={() => void shareReport()}
                    className="w-full rounded-xl bg-teal-700 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {t("Share original report")}
                  </button>
                </>
              ) : canManageProfile ? (
                <p className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">{t("No appointments found. Book a doctor first to enable sharing.")}</p>
              ) : null}
              {selectedRecord.shares.map((share) => (
                <div key={share.id} className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-600">{t("Shared with")} {share.appointment.doctor.name}</p>
                  <button
                    type="button"
                    onClick={() => void revokeShare(share.appointment.id)}
                    className="text-xs font-semibold text-rose-700"
                  >
                    {t("Revoke")}
                  </button>
                </div>
              ))}
            </>
          )}
          <Link href="/health-records" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 underline">
            <FileText className="h-4 w-4" /> {t("Open Medical Records Vault")}
          </Link>
          <p className="text-xs leading-5 text-slate-500">
            {t("Only the doctor tied to the selected appointment can access the shared original. You can revoke access from this page or the vault.")}
          </p>
        </aside>
      </div>
    </div>
  );
}
