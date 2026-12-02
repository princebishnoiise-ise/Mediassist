import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { DoctorSignInButton } from "@/components/doctor-sign-in-button";
import { LocalizedText } from "@/lib/site-language";
import { ensureDoctorsSeeded } from "../../../../prisma/seed";

export default async function DoctorConsultationsPage() {
  const session = await auth();
  if (!session?.user?.email) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-card">
        <h1 className="text-3xl font-semibold text-slate-800"><LocalizedText text="Clinician consultations" /></h1>
        <p className="mt-3 text-slate-600">
          <LocalizedText text="Sign in with the Google account linked to a doctor profile to view clinician appointments." />
        </p>
        <div className="mt-5">
          <DoctorSignInButton />
        </div>
      </section>
    );
  }

  await ensureDoctorsSeeded(prisma);
  const doctors = await prisma.doctor.findMany({
    select: { id: true, email: true, name: true },
  });
  const accountEmail = session.user.email.trim().toLocaleLowerCase();
  const doctorProfiles = doctors.filter((item) => item.email.trim().toLocaleLowerCase() === accountEmail);
  if (doctorProfiles.length === 0) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-card">
        <h1 className="text-3xl font-semibold text-slate-800"><LocalizedText text="Clinician consultations" /></h1>
        <p className="mt-3 text-slate-600">
          <LocalizedText text="This Google account is not linked to a doctor profile." />{" "}
          <LocalizedText text="For local testing, update the doctor profile with the clinician's Google sign-in email, then reload this page." />
        </p>
        <Link href="/bookings" className="mt-5 inline-block rounded-xl border border-teal-200 px-4 py-2 text-sm font-semibold text-teal-800">
          <LocalizedText text="View patient bookings" />
        </Link>
      </section>
    );
  }

  const appointments = await prisma.appointment.findMany({
    where: { doctorId: { in: doctorProfiles.map((doctor) => doctor.id) }, type: "VIDEO" },
    include: {
      doctor: { select: { name: true } },
      user: { select: { name: true, email: true } },
      familyProfile: { select: { name: true } },
      healthRecordShares: {
        where: { revokedAt: null },
        include: { record: { select: { title: true } } },
      },
    },
    orderBy: { scheduledAt: "asc" },
  });

  return (
    <div>
      <h1 className="text-3xl font-semibold text-slate-800"><LocalizedText text="Clinician consultations" /></h1>
      <p className="mb-6 mt-1 text-slate-600">
        <LocalizedText text="Appointments assigned to" />{" "}
        {doctorProfiles.length === 1 ? doctorProfiles[0].name : `${doctorProfiles.length} linked doctor profiles`}
      </p>
      {appointments.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-card">
          <p><LocalizedText text="No video appointments are assigned to your account." /></p>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appointment) => (
            <article key={appointment.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-card">
              <div>
                <p className="font-semibold text-slate-900">{appointment.familyProfile?.name || appointment.user.name || "Patient"}</p>
                <p className="text-sm font-medium text-teal-800">{appointment.doctor.name}</p>
                <p className="text-sm text-slate-600">
                  {appointment.scheduledAt
                    ? new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      }).format(appointment.scheduledAt)
                    : `${appointment.slotDay} · ${appointment.slotTime}`}
                </p>
                <p className="mt-1 text-xs text-slate-500">Booking {appointment.bookingId}</p>
                {appointment.healthRecordShares.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-xs font-semibold text-slate-700"><LocalizedText text="Patient-shared records" /></p>
                    {appointment.healthRecordShares.map((share) => (
                      <a
                        key={share.id}
                        href={`/api/doctor/shared-records/${encodeURIComponent(share.id)}`}
                        className="block text-xs font-medium text-teal-700 underline"
                      >
                        {share.record.title}
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <Link
                href={`/consult/${encodeURIComponent(appointment.bookingId)}`}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <LocalizedText text="Join consultation" />
              </Link>
            </article>
          ))}
        </div>
      )}
      <p className="mt-6 text-xs text-slate-500">
        <LocalizedText text="Clinician access is matched to the Google sign-in email on the doctor profile. For production, doctor identities must be verified before enabling accounts." />
      </p>
    </div>
  );
}
