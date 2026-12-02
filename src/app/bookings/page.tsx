import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarCheck, Mail, Phone, Video } from "lucide-react";
import { LocalizedText } from "@/lib/site-language";
import { FamilyAppointments } from "@/components/family-appointments";

export default async function BookingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const appointments = await prisma.appointment.findMany({
    where: { userId: session.user.id, familyProfileId: null },
    include: { doctor: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <h1 className="text-3xl font-semibold text-slate-800"><LocalizedText text="My bookings" /></h1>
      <p className="mt-1 mb-6 text-slate-600"><LocalizedText text="Confirmed visits, payment status, doctor contact, and video links." /></p>

      {appointments.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-card">
          <p><LocalizedText text="No appointments yet." /></p>
          <Link href="/doctors" className="mt-3 inline-block font-semibold text-teal-700">
            <LocalizedText text="Find a doctor" />
          </Link>
          <FamilyAppointments />
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((a) => (
            <article key={a.id} className="rounded-2xl bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{a.bookingId}</p>
                  <h2 className="text-lg font-semibold">{a.doctor.name}</h2>
                  <p className="text-sm text-slate-600">
                    <LocalizedText text={a.doctor.specialty} /> · <LocalizedText text={a.type === "VIDEO" ? "Video consultation" : "In-clinic visit"} />
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  {a.paymentStatus === "DEMO_PAID" ? "TEST · no money charged" : <LocalizedText text={a.paymentStatus} />}
                  {" · "}
                  {a.paymentMethod === "DEMO_CARD" ? "Demo card" : a.paymentMethod === "DEMO_UPI" ? "Demo UPI" : <LocalizedText text={a.paymentMethod} />}
                  {" · ₹"}{a.fee}
                </span>
              </div>
              <p className="mt-3 flex items-center gap-2 text-sm">
                <CalendarCheck className="h-4 w-4 text-teal-700" />
                {a.scheduledAt
                  ? new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    }).format(a.scheduledAt)
                  : `${a.slotDay} · ${a.slotTime}`}
              </p>
              <p className="flex items-center gap-2 text-sm">
                <Phone className="h-4 w-4" /> {a.doctor.phone}
              </p>
              <p className="flex items-center gap-2 text-sm">
                <Mail className="h-4 w-4" /> {a.doctor.email}
              </p>
              {a.type === "VIDEO" && (
                <Link href={`/consult/${a.bookingId}`} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white">
                  <Video className="h-4 w-4" /> <LocalizedText text="Join video call" />
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
