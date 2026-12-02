"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FamilyProfileSelector } from "@/components/family-profile-selector";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";

type MedicationSchedule = {
  id: string;
  name: string;
  dosage: string;
  frequency: "DAILY" | "SELECTED_DAYS";
  daysOfWeek: number[];
  timesOfDay: string[];
  startDate: string;
  endDate: string | null;
  timezone: string;
  active: boolean;
};

type MedicationDose = {
  id: string;
  scheduledFor: string;
  localDate: string;
  localTime: string;
  status: "PENDING" | "TAKEN" | "SKIPPED" | "MISSED";
  recordedAt: string | null;
  schedule: { id: string; name: string; dosage: string; timezone: string };
};

type Preferences = {
  timezone: string;
  emailEnabled: boolean;
  smsEnabled: boolean;
  browserEnabled: boolean;
  smsPhone: string | null;
  smsPhoneVerifiedAt: string | null;
};

type PreferenceResponse = {
  preference: Preferences;
  email: string | null;
  emailVerified: boolean;
  providers: {
    emailConfigured: boolean;
    smsVerificationConfigured: boolean;
    smsDeliveryConfigured: boolean;
  };
};

type ScheduleForm = {
  name: string;
  dosage: string;
  frequency: "DAILY" | "SELECTED_DAYS";
  daysOfWeek: number[];
  timesOfDay: string[];
  startDate: string;
  endDate: string;
  timezone: string;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function localDateInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    calendar: "gregory",
    numberingSystem: "latn",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function newScheduleForm(timezone: string): ScheduleForm {
  return {
    name: "",
    dosage: "",
    frequency: "DAILY",
    daysOfWeek: [],
    timesOfDay: ["08:00"],
    startDate: new Date().toLocaleDateString("en-CA"),
    endDate: "",
    timezone,
  };
}

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

export function MedicationReminderManager() {
  const { language, t } = useSiteLanguage();
  const [schedules, setSchedules] = useState<MedicationSchedule[]>([]);
  const [doses, setDoses] = useState<MedicationDose[]>([]);
  const [preferenceResponse, setPreferenceResponse] = useState<PreferenceResponse | null>(null);
  const [form, setForm] = useState<ScheduleForm>(() => newScheduleForm("Asia/Kolkata"));
  const [editingId, setEditingId] = useState("");
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [canManageSelectedProfile, setCanManageSelectedProfile] = useState(true);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [phone, setPhone] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [changingPhone, setChangingPhone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [busyDoseId, setBusyDoseId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedProfileIdRef = useRef("");

  async function loadSchedules(profileId = selectedProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/medications${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { schedules: MedicationSchedule[] };
    if (profileId === selectedProfileIdRef.current) setSchedules(data.schedules);
  }

  async function loadDoses(profileId = selectedProfileId) {
    const query = new URLSearchParams({ days: "31" });
    if (profileId) query.set("profileId", profileId);
    const response = await fetch(`/api/medications/doses?${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { doses: MedicationDose[] };
    if (profileId === selectedProfileIdRef.current) setDoses(data.doses);
  }

  async function loadPreferences() {
    const response = await fetch("/api/reminder-preferences", { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as PreferenceResponse;
    setPreferenceResponse(data);
    setPreferences(data.preference);
    setPhone(data.preference.smsPhone || "");
    setForm((current) => ({ ...current, timezone: data.preference.timezone }));
  }

  async function reloadData() {
    await Promise.all([loadSchedules(""), loadDoses(""), loadPreferences()]);
  }

  useEffect(() => {
    void reloadData()
      .catch((loadError: unknown) => setError(t(loadError instanceof Error ? loadError.message : "Could not load medication reminders.")))
      .finally(() => setLoading(false));
  }, []);

  async function changeProfile(profileId: string, canManage: boolean) {
    selectedProfileIdRef.current = profileId;
    setSelectedProfileId(profileId);
    setCanManageSelectedProfile(canManage);
    setSchedules([]);
    setDoses([]);
    setLoading(true);
    setError("");
    setEditingId("");
    setForm(newScheduleForm(preferences?.timezone || "Asia/Kolkata"));
    try {
      await Promise.all([loadSchedules(profileId), loadDoses(profileId)]);
    } catch (loadError) {
      if (selectedProfileIdRef.current === profileId) {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load this profile's medication history."));
      }
    } finally {
      if (selectedProfileIdRef.current === profileId) setLoading(false);
    }
  }

  const todayDoses = useMemo(() => doses.filter((dose) => dose.localDate === localDateInZone(new Date(), dose.schedule.timezone)), [doses]);
  const now = Date.now();
  const weeklyStats = useMemo(() => {
    const cutoff = now - 7 * 24 * 60 * 60 * 1000;
    return adherence(doses.filter((dose) => new Date(dose.scheduledFor).getTime() >= cutoff));
  }, [doses, now]);
  const monthlyStats = useMemo(() => {
    const cutoff = now - 30 * 24 * 60 * 60 * 1000;
    return adherence(doses.filter((dose) => new Date(dose.scheduledFor).getTime() >= cutoff));
  }, [doses, now]);

  useEffect(() => {
    if (!preferences?.browserEnabled || !("Notification" in window) || Notification.permission !== "granted") return;
    const notifyDueDoses = () => {
      const currentTime = Date.now();
      for (const dose of todayDoses) {
        const scheduledTime = new Date(dose.scheduledFor).getTime();
        if (dose.status !== "PENDING" || scheduledTime > currentTime || currentTime - scheduledTime > 5 * 60_000) continue;
        const notificationKey = `carelink-dose-reminder-${dose.id}`;
        if (localStorage.getItem(notificationKey)) continue;
        localStorage.setItem(notificationKey, "sent");
        new Notification(t("Medication reminder"), {
          body: t("A dose is due. Sign in to view your schedule."),
          tag: notificationKey,
        });
      }
    };
    notifyDueDoses();
    const interval = window.setInterval(notifyDueDoses, 60_000);
    return () => window.clearInterval(interval);
  }, [preferences?.browserEnabled, todayDoses, t]);

  function updateForm<K extends keyof ScheduleForm>(field: K, value: ScheduleForm[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function editSchedule(schedule: MedicationSchedule) {
    setEditingId(schedule.id);
    setForm({
      name: schedule.name,
      dosage: schedule.dosage,
      frequency: schedule.frequency,
      daysOfWeek: schedule.daysOfWeek,
      timesOfDay: schedule.timesOfDay,
      startDate: schedule.startDate,
      endDate: schedule.endDate || "",
      timezone: schedule.timezone,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingSchedule(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(editingId ? `/api/medications/${encodeURIComponent(editingId)}` : "/api/medications", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, endDate: form.endDate || null, familyProfileId: selectedProfileId }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setForm(newScheduleForm(preferences?.timezone || form.timezone));
      setEditingId("");
      await Promise.all([loadSchedules(selectedProfileId), loadDoses(selectedProfileId)]);
      setNotice(t(editingId ? "Medication schedule updated." : "Medication schedule saved."));
    } catch (saveError) {
      setError(t(saveError instanceof Error ? saveError.message : "Could not save this schedule."));
    } finally {
      setSavingSchedule(false);
    }
  }

  async function deleteSchedule(schedule: MedicationSchedule) {
    if (!window.confirm(t("Delete this medication schedule? Its dose history will also be deleted."))) return;
    setError("");
    try {
      const response = await fetch(`/api/medications/${encodeURIComponent(schedule.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response));
      setSchedules((current) => current.filter((item) => item.id !== schedule.id));
      setDoses((current) => current.filter((dose) => dose.schedule.id !== schedule.id));
      if (editingId === schedule.id) {
        setEditingId("");
        setForm(newScheduleForm(preferences?.timezone || "Asia/Kolkata"));
      }
      setNotice(t("Medication schedule and its dose history were deleted."));
    } catch (deleteError) {
      setError(t(deleteError instanceof Error ? deleteError.message : "Could not delete this schedule."));
    }
  }

  async function updateDose(dose: MedicationDose, status: "TAKEN" | "SKIPPED") {
    setBusyDoseId(dose.id);
    setError("");
    try {
      const response = await fetch(`/api/medication-doses/${encodeURIComponent(dose.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadDoses(selectedProfileId);
    } catch (doseError) {
      setError(t(doseError instanceof Error ? doseError.message : "Could not update this dose."));
    } finally {
      setBusyDoseId("");
    }
  }

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preferences) return;
    setSavingPreferences(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/reminder-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferences),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await loadPreferences();
      setNotice(t("Reminder preferences saved."));
    } catch (preferenceError) {
      setError(t(preferenceError instanceof Error ? preferenceError.message : "Could not save reminder preferences."));
    } finally {
      setSavingPreferences(false);
    }
  }

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) {
      setError(t("This browser does not support desktop notifications."));
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setError(t("Browser notifications were not enabled. You can still view reminders on this page."));
      return;
    }
    setPreferences((current) => current ? { ...current, browserEnabled: true } : current);
    setNotice(t("Browser notifications are enabled while this website is open."));
  }

  async function verifyPhone(action: "send" | "verify") {
    setPhoneBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/reminder-preferences/phone-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, phone, ...(action === "verify" ? { code: verificationCode } : {}) }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      if (action === "send") {
        setVerificationPending(true);
        await loadPreferences();
        setNotice(t("Verification code sent. Enter it below to confirm this phone number."));
      } else {
        setVerificationCode("");
        setVerificationPending(false);
        setChangingPhone(false);
        await loadPreferences();
        setNotice(t("Phone number verified. You can now enable SMS reminders."));
      }
    } catch (verificationError) {
      setError(t(verificationError instanceof Error ? verificationError.message : "Phone verification failed."));
    } finally {
      setPhoneBusy(false);
    }
  }

  if (loading) {
    return <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-card">{t("Loading medication schedules and reminders…")}</p>;
  }

  const historyDoses = doses.filter((dose) => dose.status !== "PENDING").slice(0, 30);

  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-white p-6 shadow-card">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">{t("Medication and health reminders")}</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">{t("Medication Schedule")}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {t("Enter medication instructions exactly as written by your clinician or prescription. MediAssist does not prescribe, interpret, or change doses.")}
        </p>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-5 text-amber-900">
          {t("Reminders help you track instructions; they do not confirm whether a medicine is appropriate. Follow your prescription and contact your healthcare provider with questions.")}
        </p>
      </header>

      <FamilyProfileSelector
        permission="medications.view"
        value={selectedProfileId}
        onChange={(profileId, canManage) => void changeProfile(profileId, !!canManage)}
        label={t("View medication schedule for")}
        disabled={savingSchedule || loading}
      />

      {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <main className="space-y-6">
          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-xl font-bold text-slate-900">{t("Today’s medication schedule")}</h2>
            {todayDoses.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">{t("No scheduled doses for today. Add a schedule or check your start date and selected days.")}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {[...todayDoses].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)).map((dose) => (
                  <article key={dose.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{dose.localTime} · {dose.schedule.name}</p>
                      <p className="mt-1 text-sm text-slate-600">{t("Dosage as entered:")} {dose.schedule.dosage}</p>
                      <p className={`mt-1 text-xs font-semibold ${dose.status === "TAKEN" ? "text-emerald-700" : dose.status === "SKIPPED" || dose.status === "MISSED" ? "text-amber-800" : "text-slate-500"}`}>
                        {t(dose.status === "PENDING" ? "Due / upcoming" : dose.status)}
                      </p>
                    </div>
                    {dose.status === "PENDING" && canManageSelectedProfile && (
                      <div className="flex gap-2">
                        <button disabled={busyDoseId === dose.id} onClick={() => void updateDose(dose, "TAKEN")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{t("Taken")}</button>
                        <button disabled={busyDoseId === dose.id} onClick={() => void updateDose(dose, "SKIPPED")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{t("Skipped")}</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <AdherenceCard label={t("Last 7 days")} stats={weeklyStats} />
            <AdherenceCard label={t("Last 30 days")} stats={monthlyStats} />
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t("Recent medication history")}</h2>
            {historyDoses.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">{t("Dose history will appear here as you mark doses taken or skipped.")}</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {historyDoses.map((dose) => (
                  <div key={dose.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">{dose.schedule.name} · {dose.schedule.dosage}</p>
                      <p className="text-xs text-slate-500">{new Intl.DateTimeFormat(getSiteLocale(language), { dateStyle: "medium", timeZone: dose.schedule.timezone }).format(new Date(dose.scheduledFor))} {t("at")} {dose.localTime}</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-600">{t(dose.status)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t("Your medication schedules")}</h2>
            {schedules.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">{t("No medication schedules saved yet.")}</p>
            ) : (
              <div className="mt-3 space-y-3">
                {schedules.map((schedule) => (
                  <article key={schedule.id} className="rounded-xl border border-slate-100 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-slate-900">{schedule.name} · {schedule.dosage}</h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {schedule.frequency === "DAILY" ? t("Daily") : schedule.daysOfWeek.map((day) => t(WEEKDAYS[day])).join(", ")} · {schedule.timesOfDay.join(", ")}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {schedule.startDate}{schedule.endDate ? ` ${t("to")} ${schedule.endDate}` : ` · ${t("no end date")}`} · {schedule.timezone}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {canManageSelectedProfile && (
                          <>
                            <button onClick={() => editSchedule(schedule)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">{t("Edit")}</button>
                            <button onClick={() => void deleteSchedule(schedule)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">{t("Delete")}</button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t("Appointments and follow-ups")}</h2>
            <p className="mt-2 text-sm leading-5 text-slate-600">
              {t("Reminder preferences can also notify you about booked appointments. Add checkups and clinician-directed follow-ups in your Care Plan.")}
            </p>
            <Link href="/care-plan" className="mt-3 inline-flex rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
              {t("Manage health follow-ups")}
            </Link>
          </section>
        </main>

        <aside className="space-y-5">
          {canManageSelectedProfile && <section className="h-fit rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t(editingId ? "Edit medication schedule" : "Add medication schedule")}</h2>
            <form onSubmit={saveSchedule} className="mt-4 space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                {t("Medication name")}
                <input required maxLength={100} value={form.name} onChange={(event) => updateForm("name", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                {t("Prescribed dosage / instructions")}
                <input required maxLength={160} value={form.dosage} onChange={(event) => updateForm("dosage", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" placeholder={t("Enter exactly as prescribed")} />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                {t("Frequency")}
                <select value={form.frequency} onChange={(event) => updateForm("frequency", event.target.value as ScheduleForm["frequency"])} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                  <option value="DAILY">{t("Every day")}</option>
                  <option value="SELECTED_DAYS">{t("Selected days of the week")}</option>
                </select>
              </label>
              {form.frequency === "SELECTED_DAYS" && (
                <fieldset>
                  <legend className="text-sm font-medium text-slate-700">{t("Days")}</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {WEEKDAYS.map((day, index) => (
                      <label key={day} className="flex items-center gap-2 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={form.daysOfWeek.includes(index)}
                          onChange={(event) => updateForm("daysOfWeek", event.target.checked ? [...form.daysOfWeek, index].sort() : form.daysOfWeek.filter((value) => value !== index))}
                        />
                        {t(day)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-slate-700">{t("Reminder times")}</legend>
                {form.timesOfDay.map((time, index) => (
                  <div key={index} className="flex gap-2">
                    <input type="time" required value={time} onChange={(event) => updateForm("timesOfDay", form.timesOfDay.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} className="flex-1 rounded-xl border border-slate-200 px-3 py-2" />
                    {form.timesOfDay.length > 1 && <button type="button" onClick={() => updateForm("timesOfDay", form.timesOfDay.filter((_, itemIndex) => itemIndex !== index))} className="rounded-lg border border-slate-200 px-3 text-sm text-slate-600">{t("Remove")}</button>}
                  </div>
                ))}
                {form.timesOfDay.length < 6 && <button type="button" onClick={() => updateForm("timesOfDay", [...form.timesOfDay, "12:00"])} className="text-xs font-semibold text-teal-800 underline">{t("Add another time")}</button>}
              </fieldset>
              <label className="block text-sm font-medium text-slate-700">
                {t("Start date")}
                <input type="date" required value={form.startDate} onChange={(event) => updateForm("startDate", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                {t("End date (optional)")}
                <input type="date" min={form.startDate} value={form.endDate} onChange={(event) => updateForm("endDate", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                {t("Timezone (IANA)")}
                <input required maxLength={80} value={form.timezone} onChange={(event) => updateForm("timezone", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" placeholder="Asia/Kolkata" />
              </label>
              <div className="flex gap-2">
                <button disabled={savingSchedule} className="flex-1 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {savingSchedule ? t("Saving…") : editingId ? t("Update schedule") : t("Save schedule")}
                </button>
                {editingId && <button type="button" onClick={() => { setEditingId(""); setForm(newScheduleForm(preferences?.timezone || "Asia/Kolkata")); }} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">{t("Cancel")}</button>}
              </div>
            </form>
          </section>}

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900">{t("Notification preferences")}</h2>
            {!preferences || !preferenceResponse ? (
              <p className="mt-3 text-sm text-slate-500">{t("Loading notification settings…")}</p>
            ) : (
              <>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  {t("Timezone for new schedules:")} {preferences.timezone}. {t("Existing schedules keep their saved timezone.")}
                </p>
                <form onSubmit={savePreferences} className="mt-3 space-y-3">
                  <label className="block text-sm font-medium text-slate-700">
                    {t("Default timezone")}
                    <input required maxLength={80} value={preferences.timezone} onChange={(event) => setPreferences((current) => current ? { ...current, timezone: event.target.value } : current)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                  </label>
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={preferences.emailEnabled} onChange={(event) => setPreferences((current) => current ? { ...current, emailEnabled: event.target.checked } : current)} />
                    <span>{t("Email reminders to")} {preferenceResponse.email || t("no account email")}
                      <span className="block text-xs text-slate-500">{t(preferenceResponse.emailVerified ? "Account email verified" : "Verified account email required")} · {t(preferenceResponse.providers.emailConfigured ? "Email provider ready" : "Email provider not configured")}</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={preferences.browserEnabled} onChange={(event) => {
                      if (event.target.checked) void enableBrowserNotifications();
                      else setPreferences((current) => current ? { ...current, browserEnabled: false } : current);
                    }} />
                    <span>{t("Browser notifications while this site is open")}
                      <span className="block text-xs text-slate-500">{t("Requires browser permission; the in-site schedule is always available.")}</span>
                    </span>
                  </label>
                  <button disabled={savingPreferences} className="w-full rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    {savingPreferences ? t("Saving…") : t("Save preferences")}
                  </button>
                </form>
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <h3 className="text-sm font-semibold text-slate-800">{t("SMS reminders")}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    {t("SMS requires a configured provider, phone ownership verification, and may incur charges. Messages contain no medication name or dosage.")}
                  </p>
                  {preferences.smsPhoneVerifiedAt && !changingPhone && !verificationPending && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-sm text-emerald-800">{t("Verified:")} {preferences.smsPhone}</p>
                      <button type="button" onClick={() => { setChangingPhone(true); setPhone(""); }} className="text-xs font-semibold text-teal-800 underline">{t("Change number")}</button>
                    </div>
                  )}
                  {(!preferences.smsPhoneVerifiedAt || changingPhone || verificationPending) && (
                    <>
                      <label className="mt-2 block text-xs font-medium text-slate-600">
                        {t("Phone in international format")}
                        <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+14155550123" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      {preferenceResponse.providers.smsVerificationConfigured ? (
                        <div className="mt-2 flex gap-2">
                          <button disabled={phoneBusy} onClick={() => void verifyPhone("send")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{t("Send verification code")}</button>
                          {verificationPending && (
                            <>
                              <input aria-label={t("Verification code")} value={verificationCode} onChange={(event) => setVerificationCode(event.target.value)} inputMode="numeric" placeholder={t("Code")} className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                              <button disabled={phoneBusy || !verificationCode} onClick={() => void verifyPhone("verify")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{t("Verify")}</button>
                            </>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-amber-800">{t("SMS verification provider is not configured.")}</p>
                      )}
                    </>
                  )}
                  {preferences.smsPhoneVerifiedAt && !changingPhone && (
                    <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={preferences.smsEnabled} onChange={(event) => setPreferences((current) => current ? { ...current, smsEnabled: event.target.checked } : current)} />
                      <span>{t("Enable SMS reminders")}
                        <span className="block text-xs text-slate-500">{t(preferenceResponse.providers.smsDeliveryConfigured ? "SMS delivery provider ready" : "SMS delivery provider not configured")}</span>
                      </span>
                    </label>
                  )}
                </div>
              </>
            )}
          </section>
        </aside>
      </div>

      <p className="text-xs leading-5 text-slate-500">
        {t("Website and browser reminders depend on this page being open. Email/SMS reminders require the hosted scheduled-job endpoint and configured providers. A reminder is not proof that a dose was taken.")}
      </p>
    </div>
  );
}

function adherence(items: MedicationDose[]) {
  const taken = items.filter((dose) => dose.status === "TAKEN").length;
  const skipped = items.filter((dose) => dose.status === "SKIPPED").length;
  const missed = items.filter((dose) => dose.status === "MISSED").length;
  const recorded = taken + skipped + missed;
  return { taken, skipped, missed, percentage: recorded ? Math.round((taken / recorded) * 100) : null };
}

function AdherenceCard({ label, stats }: { label: string; stats: ReturnType<typeof adherence> }) {
  const { t } = useSiteLanguage();
  return (
    <article className="rounded-2xl bg-white p-5 shadow-card">
      <h2 className="text-sm font-semibold text-slate-700">{label} {t("adherence")}</h2>
      <p className="mt-2 text-3xl font-bold text-teal-800">{stats.percentage === null ? "—" : `${stats.percentage}%`}</p>
      <p className="mt-2 text-xs text-slate-500">{t("Taken")} {stats.taken} · {t("Skipped")} {stats.skipped} · {t("Missed")} {stats.missed}</p>
    </article>
  );
}
