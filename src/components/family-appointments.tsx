"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Video } from "lucide-react";
import { FamilyProfileSelector } from "@/components/family-profile-selector";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";

type FamilyAppointment = {
  id: string;
  bookingId: string;
  type: string;
  slotDay: string;
  slotTime: string;
  scheduledAt: string | null;
  fee: number;
  paymentStatus: string;
  paymentMethod: string;
  doctor: { name: string; specialty: string };
};

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "Could not load family appointments.";
}

export function FamilyAppointments() {
  const { language, t } = useSiteLanguage();
  const [profileId, setProfileId] = useState("");
  const [appointments, setAppointments] = useState<FamilyAppointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profileId) {
      setAppointments([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    setAppointments([]);
    void fetch(`/api/bookings?profileId=${encodeURIComponent(profileId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        return response.json() as Promise<{ appointments: FamilyAppointment[] }>;
      })
      .then((data) => {
        if (active) setAppointments(data.appointments);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load family appointments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId]);

  return (
    <section className="mt-8 space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-slate-800">{t("Family appointments")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("View appointments only for a family profile you are authorized to access.")}</p>
      </div>
      <FamilyProfileSelector
        permission="appointments.view"
        value={profileId}
        onChange={setProfileId}
        label={t("View appointments for")}
      />
      {!profileId && <p className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-card">{t("Select a family profile to view its appointments.")}</p>}
      {loading && <p role="status" className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-card">{t("Loading appointments…")}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {profileId && !loading && !error && appointments.length === 0 && (
        <p className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-card">{t("No appointments for this profile yet.")}</p>
      )}
      {appointments.map((appointment) => (
        <article key={appointment.id} className="rounded-xl bg-white p-5 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{appointment.bookingId}</p>
          <h3 className="mt-1 font-semibold text-slate-900">{appointment.doctor.name}</h3>
          <p className="text-sm text-slate-600">{appointment.doctor.specialty} · {t(appointment.type === "VIDEO" ? "Video consultation" : "In-clinic visit")}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
            <CalendarCheck className="h-4 w-4 text-teal-700" />
            {appointment.scheduledAt
              ? new Intl.DateTimeFormat(getSiteLocale(language), {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Kolkata",
                }).format(new Date(appointment.scheduledAt))
              : `${appointment.slotDay} · ${appointment.slotTime}`}
          </p>
          {appointment.type === "VIDEO" && (
            <Link href={`/consult/${appointment.bookingId}`} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white">
              <Video className="h-4 w-4" /> {t("Join video call")}
            </Link>
          )}
        </article>
      ))}
    </section>
  );
}
