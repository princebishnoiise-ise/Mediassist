"use client";

import { useEffect, useMemo, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Mail, MapPin, Phone, Video, Building2, IndianRupee, Star, Clock3, ShieldCheck } from "lucide-react";
import { CITIES, CITY_LOCALITIES } from "@/lib/cities";
import { BookingReceipt, CheckoutModal, CheckoutDoctor } from "@/components/checkout-modal";
import { FamilyProfileSelector } from "@/components/family-profile-selector";
import { formatSlotDay } from "@/lib/appointment-schedule";
import { useSiteLanguage } from "@/lib/site-language";

type Slot = { id: string; day: string; time: string; type: string; booked: boolean };
type Doctor = CheckoutDoctor & {
  city: string;
  locality: string;
  address: string;
  rating: number;
  videoAvailable: boolean;
  experienceYrs: number;
  slots: Slot[];
};

const SLOT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function timeInMinutes(time: string) {
  const match = /^(\d{1,2}):(\d{2})\s(AM|PM)$/i.exec(time);
  if (!match) return -1;

  const hour = (Number(match[1]) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  return hour * 60 + Number(match[2]);
}

function getVisibleSlots(slots: Slot[]) {
  const datedSlots = slots
    .filter((slot) => /^\d{4}-\d{2}-\d{2}$/.test(slot.day))
    .sort((a, b) => a.day.localeCompare(b.day) || timeInMinutes(a.time) - timeInMinutes(b.time));
  const weeklySlots = SLOT_DAYS.flatMap((day) => {
    const daySlots = slots
      .filter((slot) => slot.day === day)
      .map((slot) => ({ slot, minutes: timeInMinutes(slot.time) }))
      .filter(({ minutes }) => minutes >= 0)
      .sort((a, b) => a.minutes - b.minutes);

    const morning = daySlots.find(({ minutes }) => minutes < 12 * 60)?.slot;
    const afternoon = daySlots.find(({ minutes }) => minutes >= 12 * 60 && minutes < 18 * 60)?.slot;
    return [morning, afternoon].filter((slot): slot is Slot => slot !== undefined);
  });
  return [...datedSlots, ...weeklySlots].slice(0, 12);
}

export function DoctorDirectory({ videoOnlyDefault = false }: { videoOnlyDefault?: boolean }) {
  const { t } = useSiteLanguage();
  const { data: session, status } = useSession();
  const router = useRouter();
  const [city, setCity] = useState("");
  const [locality, setLocality] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [videoOnly, setVideoOnly] = useState(videoOnlyDefault);
  const [familyProfileId, setFamilyProfileId] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [applied, setApplied] = useState({ city: "", locality: "" });
  const [tab, setTab] = useState<Record<string, "IN_CLINIC" | "VIDEO">>({});
  const [checkout, setCheckout] = useState<{
    doctor: Doctor;
    type: "IN_CLINIC" | "VIDEO";
    slotDay: string;
    slotTime: string;
    familyProfileId: string;
  } | null>(null);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  async function load(
    nextCity = city,
    nextLocality = locality,
    nextSpecialty = specialty,
    nextVideoOnly = videoOnly,
  ) {
    const params = new URLSearchParams();
    if (nextCity) params.set("city", nextCity);
    if (nextLocality) params.set("locality", nextLocality);
    if (nextSpecialty) params.set("specialty", nextSpecialty);
    if (nextVideoOnly) params.set("video", "1");
    setLoading(true);
    try {
      const res = await fetch(`/api/doctors?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as {
        doctors?: Doctor[];
        filters?: { city: string; locality: string };
      };
      setDoctors(Array.isArray(data.doctors) ? data.doctors : []);
      setApplied(data.filters || { city: nextCity, locality: nextLocality });
    } catch {
      setDoctors([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedCity = params.get("city") || "";
    const requestedLocality = params.get("locality") || "";
    const requestedSpecialty = params.get("specialty") || "";
    const requestedVideoOnly = params.has("video") ? params.get("video") === "1" : videoOnlyDefault;
    setCity(requestedCity);
    setLocality(requestedLocality);
    setSpecialty(requestedSpecialty);
    setVideoOnly(requestedVideoOnly);
    load(requestedCity, requestedLocality, requestedSpecialty, requestedVideoOnly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const specialties = useMemo(() => Array.from(new Set(doctors.map((d) => d.specialty))).sort(), [doctors]);

  function downloadReceipt() {
    if (!receipt) return;
    const isDemoPayment = receipt.paymentStatus === "DEMO_PAID";
    const paymentMethod =
      receipt.paymentMethod === "DEMO_CARD" ? "Demo card" :
      receipt.paymentMethod === "DEMO_UPI" ? "Demo UPI" :
      receipt.paymentMethod;
    const lines = [
      "MediAssist booking receipt",
      `Booking ID: ${receipt.bookingId}`,
      `Doctor: ${receipt.doctor.name} (${receipt.doctor.specialty})`,
      `Hospital: ${receipt.doctor.hospital}`,
      `Visit: ${receipt.type === "VIDEO" ? "Video consultation" : "In-clinic visit"}`,
      `Date and time: ${formatSlotDay(receipt.slotDay)} · ${receipt.slotTime}`,
      `Payment method: ${paymentMethod}`,
      `Payment status: ${isDemoPayment ? "SIMULATED — no money charged" : receipt.paymentStatus}`,
      `Consultation fee: INR ${receipt.fee}`,
      `${isDemoPayment ? "Demo total (not charged)" : "Total paid"}: INR ${receipt.totalPaid}`,
      `Payment reference: ${receipt.paymentId}`,
    ];
    const file = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mediassist-receipt-${receipt.bookingId}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function startBook(doctor: Doctor, type: "IN_CLINIC" | "VIDEO", slot: Slot) {
    if (status !== "authenticated") {
      void signIn("google", { callbackUrl: typeof window !== "undefined" ? window.location.pathname : "/doctors" });
      return;
    }
    setCheckout({ doctor, type, slotDay: slot.day, slotTime: slot.time, familyProfileId });
  }

  return (
    <div>
      <div role="note" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <p className="font-semibold">Demo directory — these are not real doctors.</p>
        <p className="mt-1 text-sm">
          All doctor profiles and appointments are fictional examples for demonstration only. They do not provide real medical care.
        </p>
      </div>
      {status === "authenticated" && (
        <div className="mb-4">
          <FamilyProfileSelector
            permission="appointments.manage"
            value={familyProfileId}
            onChange={setFamilyProfileId}
            label="Book appointment for"
          />
        </div>
      )}
      <div className="rounded-2xl bg-white p-4 shadow-card">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-sm font-medium">
            {t("City")}
            <select
              className="mt-1 w-full rounded-xl border px-3 py-2"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setLocality("");
              }}
            >
              <option value="">{t("Auto (your profile)")}</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>{t(c)}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            {t("Locality")}
            <select
              className="mt-1 w-full rounded-xl border px-3 py-2"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
            >
              <option value="">{t("All localities")}</option>
              {(CITY_LOCALITIES[city] || []).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            {t("Specialty")}
            <select className="mt-1 w-full rounded-xl border px-3 py-2" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
              <option value="">{t("All")}</option>
              {specialties.map((s) => (
                <option key={s} value={s}>{t(s)}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={videoOnly} onChange={(e) => setVideoOnly(e.target.checked)} />
              {t("Video only")}
            </label>
            <button onClick={() => load()} className="ml-auto rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
              {t("Search")}
            </button>
          </div>
        </div>
        {applied.city && (
          <p className="mt-3 text-sm text-teal-800">
            {t("Showing doctors in")} {t(applied.city)}
            {applied.locality ? `, ${t("prioritising")} ${applied.locality}` : ""}.
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-5">
        {loading && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-card">{t("Loading doctors…")}</p>}
        {!loading && doctors.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-card">
            {t("No doctors match these filters. Try another city, locality, or specialty.")}
          </p>
        )}
        {doctors.map((doctor) => {
          const mode = tab[doctor.id] || ((videoOnlyDefault || videoOnly) && doctor.videoAvailable ? "VIDEO" : "IN_CLINIC");
          const slots = getVisibleSlots(doctor.slots.filter((s) => s.type === mode));
          return (
            <article key={doctor.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card transition hover:border-teal-100 hover:shadow-lg hover:shadow-teal-900/5">
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-teal-100 to-emerald-100 text-lg font-extrabold text-teal-800 ring-1 ring-teal-200/70">
                      {doctor.name
                        .replace(/^Dr\.\s*/i, "")
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{doctor.name}</h2>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" /> {t("Verified")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-teal-800">{t(doctor.specialty)}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          {doctor.rating.toFixed(1)} <span className="font-normal text-slate-500">{t("sample")}</span>
                        </span>
                        <span>{doctor.experienceYrs} {t("years experience")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-teal-100 bg-teal-50/70 px-3 py-2 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">{t("Consultation")}</p>
                    <p className="mt-0.5 flex items-center justify-end text-lg font-extrabold text-slate-900">
                      <IndianRupee className="h-4 w-4" />{doctor.fee}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-1.5 border-t border-slate-100 pt-4 text-sm text-slate-600 sm:grid-cols-2">
                  <p className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 shrink-0 text-slate-400" /> {doctor.hospital}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" /> {doctor.locality}, {t(doctor.city)}
                  </p>
                </div>

                <div className="mt-4 inline-flex rounded-xl bg-slate-100 p-1" aria-label={t("Consultation type")}>
                  <button
                    onClick={() => setTab({ ...tab, [doctor.id]: "IN_CLINIC" })}
                    aria-pressed={mode === "IN_CLINIC"}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      mode === "IN_CLINIC" ? "bg-white text-teal-800 shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> {t("In-Clinic")}</span>
                  </button>
                  <button
                    disabled={!doctor.videoAvailable}
                    onClick={() => setTab({ ...tab, [doctor.id]: "VIDEO" })}
                    aria-pressed={mode === "VIDEO"}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      mode === "VIDEO" ? "bg-white text-sky-800 shadow-sm" : "text-slate-600 hover:text-slate-900"
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    <span className="inline-flex items-center gap-1.5"><Video className="h-3.5 w-3.5" /> {t("Video Consult")}</span>
                  </button>
                </div>

                {mode === "IN_CLINIC" ? (
                  <div className="mt-3 space-y-1 text-sm text-slate-600">
                    <p>{doctor.address}</p>
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4" /> {doctor.phone}
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="h-4 w-4" /> {doctor.email}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 flex items-center gap-2 text-sm text-sky-800">
                    <Video className="h-4 w-4" /> {t("Online slot — a meeting link is generated after payment.")}
                  </p>
                )}

                <div className="mt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Clock3 className="h-3.5 w-3.5 text-teal-700" /> {t("Available time slots")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {slots.length === 0 && <p className="text-sm text-slate-500">{t("No open slots in this mode.")}</p>}
                    {slots.map((slot) => (
                      <button
                        key={slot.id}
                        onClick={() => startBook(doctor, mode, slot)}
                        className="rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-semibold text-teal-800 transition hover:border-teal-500 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                      >
                        {t(formatSlotDay(slot.day))} · {slot.time}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {checkout && session && (
        <CheckoutModal
          doctor={checkout.doctor}
          type={checkout.type}
          slotDay={checkout.slotDay}
          slotTime={checkout.slotTime}
          familyProfileId={checkout.familyProfileId}
          onClose={() => setCheckout(null)}
          onBooked={(apt) => {
            setCheckout(null);
            setReceipt(apt);
            load();
          }}
        />
      )}

      {receipt && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="receipt-title" className="booking-receipt-print w-full max-w-lg rounded-2xl bg-white p-6 shadow-card">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                {receipt.paymentStatus === "DEMO_PAID" ? "MediAssist · Demo · No charge" : "MediAssist · Test Mode"}
              </p>
              <h3 id="receipt-title" className="mt-1 text-xl font-semibold text-teal-800">{t("Booking confirmed")}</h3>
              <p className="mt-2 text-sm text-slate-600">
                {receipt.paymentStatus === "DEMO_PAID" ? "Your demo booking is saved. No money was charged." : t("Your payment and booking are confirmed.")}
              </p>
            </div>
            <dl className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-slate-500">{t("Booking ID")}</dt><dd className="font-semibold">{receipt.bookingId}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">{t("Doctor")}</dt><dd className="text-right">{receipt.doctor.name} · {receipt.doctor.specialty}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">{t("Visit")}</dt><dd>{t(receipt.type === "VIDEO" ? "Video consultation" : "In-clinic visit")}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">{t("Date and time")}</dt><dd>{t(formatSlotDay(receipt.slotDay))} · {receipt.slotTime}</dd></div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t("Payment")}</dt>
                <dd>
                  {receipt.paymentStatus === "DEMO_PAID"
                    ? receipt.paymentMethod === "DEMO_CARD" ? "Test card · Simulated" : "Test UPI · Simulated"
                    : `${t(receipt.paymentMethod)} · ${t(receipt.paymentStatus)}`}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 font-semibold">
                <dt>{receipt.paymentStatus === "DEMO_PAID" ? "Demo total (not charged)" : t("Total paid")}</dt>
                <dd>₹{receipt.totalPaid}</dd>
              </div>
              <div className="break-all text-xs text-slate-400">
                {receipt.paymentStatus === "DEMO_PAID" ? "Demo reference" : t("Test payment reference")}: {receipt.paymentId}
              </div>
            </dl>
            <div className="no-print mt-5 flex flex-wrap justify-center gap-2">
              <button onClick={downloadReceipt} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 px-4 py-2 text-sm font-semibold text-teal-800">
                {t("Download receipt")}
              </button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
                {t("Print receipt")}
              </button>
              <button onClick={() => router.push("/bookings")} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
                {t("View my bookings")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
