"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { CalendarDays, FlaskConical, MapPin } from "lucide-react";
import { CITIES } from "@/lib/cities";
import { diagnosticPackages } from "@/lib/diagnostic-packages";
import { FamilyProfileSelector } from "@/components/family-profile-selector";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";

type DiagnosticBooking = {
  bookingId: string;
  packageName: string;
  price: number;
  collectionType: string;
  location: string;
  scheduledAt: string;
  status: string;
};

const TIMES = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00"];
const today = new Date();
const MIN_DATE = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

export function DiagnosticsDirectory() {
  const { language, t } = useSiteLanguage();
  const [bookings, setBookings] = useState<DiagnosticBooking[]>([]);
  const [packageId, setPackageId] = useState<string>(diagnosticPackages[0].id);
  const [collectionType, setCollectionType] = useState("HOME");
  const [city, setCity] = useState(CITIES[0]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState(TIMES[0]);
  const [familyProfileId, setFamilyProfileId] = useState("");
  const [canManageProfile, setCanManageProfile] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedProfileIdRef = useRef("");
  const selected = diagnosticPackages.find((item) => item.id === packageId) || diagnosticPackages[0];

  async function loadBookings(profileId = familyProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/diagnostics/bookings${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const data = (await response.json()) as { bookings: DiagnosticBooking[] };
    if (profileId === selectedProfileIdRef.current) setBookings(data.bookings);
  }

  async function changeProfile(profileId: string, canManage: boolean) {
    selectedProfileIdRef.current = profileId;
    setFamilyProfileId(profileId);
    setCanManageProfile(canManage);
    setBookings([]);
    setLoading(true);
    setError("");
    try {
      await loadBookings(profileId);
    } catch (loadError) {
      if (selectedProfileIdRef.current === profileId) {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load diagnostic requests."));
      }
    } finally {
      if (selectedProfileIdRef.current === profileId) setLoading(false);
    }
  }

  useEffect(() => {
    void loadBookings()
      .catch((loadError: unknown) => setError(t(loadError instanceof Error ? loadError.message : "Could not load bookings.")))
      .finally(() => setLoading(false));
  }, []);

  async function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId, collectionType, city, date, time, familyProfileId }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const data = (await response.json()) as { booking: DiagnosticBooking };
      setNotice(t("Request {bookingId} saved. This demo is not connected to a diagnostic provider, so it is not a confirmed lab appointment.").replace("{bookingId}", data.booking.bookingId));
      await loadBookings(familyProfileId);
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : "Could not submit this request."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-4 flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-teal-700" />
          <h2 className="text-xl font-bold text-slate-900">{t("Sample test packages")}</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {diagnosticPackages.map((item) => (
            <article key={item.id} className={`rounded-2xl border bg-white p-5 shadow-card ${packageId === item.id ? "border-teal-500 ring-2 ring-teal-100" : "border-slate-100"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{t(item.category)}</p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{t(item.name)}</h3>
                </div>
                <span className="text-lg font-extrabold text-slate-900">₹{item.price}</span>
              </div>
              <p className="mt-2 text-sm text-slate-600">{t(item.description)}</p>
              <p className="mt-3 text-xs text-slate-500">{t("Includes:")} {item.includes}</p>
              <button type="button" onClick={() => setPackageId(item.id)} className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
                {t(packageId === item.id ? "Selected" : "Choose package")}
              </button>
            </article>
          ))}
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          {t("Demo catalogue and prices only. Package contents and suitability must be confirmed by a qualified provider; these examples are not medical recommendations.")}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="lg:col-span-2">
          <FamilyProfileSelector
            permission="appointments.view"
            value={familyProfileId}
            onChange={(profileId, canManage) => void changeProfile(profileId, !!canManage)}
            label={t("Request tests for")}
            disabled={busy || loading}
          />
        </div>
        <section className="rounded-2xl bg-white p-5 shadow-card">
          <h2 className="text-xl font-bold text-slate-900">{t("Request a collection")}</h2>
          <form onSubmit={book} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              {t("Collection option")}
              <select value={collectionType} onChange={(event) => setCollectionType(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                <option value="HOME">{t("Home collection")}</option>
                <option value="CENTRE">{t("At a centre")}</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("City")}
              <select value={city} onChange={(event) => setCity(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                {CITIES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("Preferred date")}
              <input required type="date" min={MIN_DATE} value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("Preferred time")}
              <select value={time} onChange={(event) => setTime(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                {TIMES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <div className="rounded-xl bg-slate-50 p-3 text-sm sm:col-span-2">
              <p className="font-semibold text-slate-800">{selected.name} · ₹{selected.price}</p>
              <p className="mt-1 flex items-center gap-1 text-slate-600"><MapPin className="h-4 w-4" /> {city} · {t(collectionType === "HOME" ? "Home collection request" : "Centre visit request")}</p>
            </div>
            {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
            {notice && <p role="status" className="text-sm text-emerald-800 sm:col-span-2">{notice}</p>}
            <button disabled={busy || !date || !canManageProfile} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">
              {busy ? t("Submitting…") : t("Save demo request")}
            </button>
          </form>
          {familyProfileId && !canManageProfile && <p className="mt-3 text-xs text-amber-900">{t("You have view-only access. Booking a test requires permission to manage appointments.")}</p>}
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><CalendarDays className="h-5 w-5 text-teal-700" /> {t("My requests")}</h2>
          {loading && <p className="mt-4 text-sm text-slate-500">{t("Loading…")}</p>}
          {!loading && bookings.length === 0 && <p className="mt-4 text-sm text-slate-500">{t("Your requests will appear here.")}</p>}
          <div className="mt-3 space-y-3">
            {bookings.map((item) => (
              <article key={item.bookingId} className="rounded-xl border border-slate-100 p-3">
                <p className="font-semibold text-slate-800">{item.packageName}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {new Intl.DateTimeFormat(getSiteLocale(language), { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.scheduledAt))}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t(item.collectionType === "HOME" ? "Home collection" : "Centre")} · {item.location} · ₹{item.price}</p>
                <p className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900">{t(item.status)} · {t("demo only")}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
