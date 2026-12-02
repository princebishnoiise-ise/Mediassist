import Link from "next/link";
import {
  Activity,
  CalendarDays,
  ClipboardList,
  FileText,
  HeartPulse,
  Pill,
} from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isLocalDemoPaymentMode } from "@/lib/payment-mode";
import { prisma } from "@/lib/prisma";
import { LocalizedText } from "@/lib/site-language";
import { FamilyHealthTimeline } from "@/components/family-health-timeline";

const TIME_ZONE = "Asia/Kolkata";

type ActivityKind = "appointment" | "diagnostic" | "record" | "careTask";

type DashboardActivity = {
  id: string;
  kind: ActivityKind;
  label: string;
  title: string;
  date: Date;
  href: string;
};

function formatDate(date: Date, includeTime = false) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
    timeZone: TIME_ZONE,
  }).format(date);
}

function monthKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

function createActivityMonths(now: Date) {
  const currentParts = new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(currentParts.find((part) => part.type === "year")?.value);
  const month = Number(currentParts.find((part) => part.type === "month")?.value);

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 6 + index, 1));
    return {
      key: monthKey(date),
      label: new Intl.DateTimeFormat("en-IN", {
        month: "short",
        timeZone: "UTC",
      }).format(date),
      counts: {
        appointment: 0,
        diagnostic: 0,
        record: 0,
        careTask: 0,
      },
    };
  });
}

const activityKinds: { key: ActivityKind; label: string; color: string }[] = [
  { key: "appointment", label: "Appointments", color: "bg-teal-600" },
  { key: "diagnostic", label: "Diagnostics", color: "bg-sky-500" },
  { key: "record", label: "Records", color: "bg-blue-500" },
  { key: "careTask", label: "Care tasks", color: "bg-amber-500" },
];

const recordLabels: Record<string, string> = {
  PRESCRIPTION: "Prescription",
  TEST_REPORT: "Test report",
  OTHER: "Other medical document",
};

export default async function HealthDashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const now = new Date();
  const paymentStatuses = isLocalDemoPaymentMode() ? ["PAID", "DEMO_PAID"] : ["PAID"];
  const userId = session.user.id;

  const [profile, appointments, diagnostics, careTasks, records] = await Promise.all([
    prisma.healthProfile.findUnique({
      where: { userId },
      select: { medications: true },
    }),
    prisma.appointment.findMany({
      where: { userId, familyProfileId: null, paymentStatus: { in: paymentStatuses } },
      select: {
        id: true,
        bookingId: true,
        type: true,
        scheduledAt: true,
        createdAt: true,
        doctor: { select: { name: true, specialty: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.diagnosticBooking.findMany({
      where: { userId, familyProfileId: null },
      select: {
        id: true,
        packageName: true,
        scheduledAt: true,
      },
      orderBy: { scheduledAt: "desc" },
    }),
    prisma.careTask.findMany({
      where: { userId, familyProfileId: null },
      select: {
        id: true,
        title: true,
        status: true,
        dueAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.healthRecord.findMany({
      where: { userId, familyProfileId: null },
      select: {
        id: true,
        title: true,
        category: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const scheduledAppointments = appointments.filter(
    (appointment): appointment is (typeof appointments)[number] & { scheduledAt: Date } =>
      appointment.scheduledAt !== null,
  );
  const upcomingAppointments = scheduledAppointments
    .filter((appointment) => appointment.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
  const pastAppointments = scheduledAppointments
    .filter((appointment) => appointment.scheduledAt < now)
    .sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
  const reminders = careTasks
    .filter(
      (task): task is (typeof careTasks)[number] & { dueAt: Date } =>
        task.status === "PENDING" && task.dueAt !== null,
    )
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const medicationText = profile?.medications.trim() || "";
  const hasMedicationText = medicationText !== "" && medicationText.toLowerCase() !== "none";

  const activities: DashboardActivity[] = [
    ...appointments.map((appointment) => ({
      id: `appointment-${appointment.id}`,
      kind: "appointment" as const,
      label: appointment.scheduledAt
        ? appointment.type === "VIDEO"
          ? "Video consultation"
          : "In-clinic visit"
        : "Appointment date not recorded",
      title: appointment.doctor.name,
      date: appointment.scheduledAt || appointment.createdAt,
      href: "/bookings",
    })),
    ...diagnostics.map((diagnostic) => ({
      id: `diagnostic-${diagnostic.id}`,
      kind: "diagnostic" as const,
      label: "Diagnostic booking",
      title: diagnostic.packageName,
      date: diagnostic.scheduledAt,
      href: "/diagnostics",
    })),
    ...records.map((record) => ({
      id: `record-${record.id}`,
      kind: "record" as const,
      label: recordLabels[record.category] || "Health record",
      title: record.title,
      date: record.createdAt,
      href: `/api/health-records/${encodeURIComponent(record.id)}`,
    })),
    ...careTasks.map((task) => ({
      id: `care-task-${task.id}`,
      kind: "careTask" as const,
      label: "Care task",
      title: task.title,
      date: task.createdAt,
      href: "/care-plan",
    })),
  ];

  const historicalActivities = activities
    .filter((activity) => activity.date <= now)
    .sort((a, b) => b.date.getTime() - a.date.getTime());
  const recentActivities = historicalActivities.slice(0, 5);
  const timeline = historicalActivities.slice(0, 12).reverse();
  const activityMonths = createActivityMonths(now);
  const monthsByKey = new Map(activityMonths.map((month) => [month.key, month]));

  for (const activity of historicalActivities) {
    const month = monthsByKey.get(monthKey(activity.date));
    if (month) month.counts[activity.kind] += 1;
  }

  const maxMonthlyActivity = Math.max(
    0,
    ...activityMonths.map((month) =>
      Object.values(month.counts).reduce((total, count) => total + count, 0),
    ),
  );
  const medicationStats = [
    { label: "Past appointments", value: pastAppointments.length, icon: CalendarDays },
    { label: "Upcoming appointments", value: upcomingAppointments.length, icon: HeartPulse },
    { label: "Health records", value: records.length, icon: FileText },
    { label: "Open reminders", value: reminders.length, icon: ClipboardList },
  ];

  return (
    <div className="space-y-7">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
          <LocalizedText text="Personal Health Dashboard" />
        </p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">
          <LocalizedText text="Your health overview" />
        </h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          <LocalizedText text="Your saved health information and care activity, all in one place." />
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {medicationStats.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-600"><LocalizedText text={label} /></p>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
          </article>
        ))}
      </section>

      <FamilyHealthTimeline />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.9fr)]">
        <main className="space-y-6">
          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900"><LocalizedText text="Upcoming appointments" /></h2>
                <p className="mt-1 text-sm text-slate-500"><LocalizedText text="Your confirmed future consultations." /></p>
              </div>
              <Link href="/doctors" className="text-sm font-semibold text-teal-700 hover:text-teal-800">
                <LocalizedText text="Find a doctor" />
              </Link>
            </div>
            {upcomingAppointments.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No upcoming appointments scheduled." />
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {upcomingAppointments.slice(0, 5).map((appointment) => (
                  <article key={appointment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{appointment.doctor.name}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{appointment.doctor.specialty}</p>
                      <p className="mt-1 text-xs font-medium text-teal-800">
                        <LocalizedText text={appointment.type === "VIDEO" ? "Video consultation" : "In-clinic visit"} />
                      </p>
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      {appointment.scheduledAt ? formatDate(appointment.scheduledAt, true) : ""}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900"><LocalizedText text="Consultation history" /></h2>
                <p className="mt-1 text-sm text-slate-500">
                  <LocalizedText text="Past appointments are based on their scheduled date and do not confirm attendance." />
                </p>
              </div>
              <Link href="/bookings" className="text-sm font-semibold text-teal-700 hover:text-teal-800">
                <LocalizedText text="View all appointments" />
              </Link>
            </div>
            {pastAppointments.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No past appointments yet." />
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {pastAppointments.slice(0, 5).map((appointment) => (
                  <article key={appointment.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="font-medium text-slate-900">{appointment.doctor.name}</p>
                      <p className="text-sm text-slate-500">
                        <LocalizedText text={appointment.type === "VIDEO" ? "Video consultation" : "In-clinic visit"} />
                      </p>
                    </div>
                    <p className="text-sm text-slate-600">
                      {appointment.scheduledAt ? formatDate(appointment.scheduledAt, true) : ""}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-xl font-bold text-slate-900"><LocalizedText text="Medical timeline" /></h2>
            </div>
            {timeline.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No timeline events yet." />
              </p>
            ) : (
              <ol className="mt-5 space-y-0">
                {timeline.map((activity, index) => (
                  <li key={activity.id} className="relative flex gap-4 pb-5 last:pb-0">
                    {index < timeline.length - 1 && <span aria-hidden="true" className="absolute left-[9px] top-5 h-full w-px bg-slate-200" />}
                    <span className="relative z-10 mt-1 h-5 w-5 shrink-0 rounded-full border-4 border-teal-100 bg-teal-600" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <Link href={activity.href} className="font-semibold text-slate-900 hover:text-teal-800">
                          {activity.title}
                        </Link>
                        <time dateTime={activity.date.toISOString()} className="text-xs text-slate-500">
                          {formatDate(activity.date)}
                        </time>
                      </div>
                      <p className="mt-0.5 text-sm text-slate-600"><LocalizedText text={activity.label} /></p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </main>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <Pill className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900"><LocalizedText text="Current medications" /></h2>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              <LocalizedText text="Medication information comes from your health profile; it is not a prescription." />
            </p>
            {hasMedicationText ? (
              <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                {medicationText}
              </p>
            ) : (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No medications are listed in your health profile." />
              </p>
            )}
            <Link href="/onboarding" className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:text-teal-800">
              <LocalizedText text="Update health profile" />
            </Link>
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900"><LocalizedText text="Upcoming reminders" /></h2>
              <Link href="/care-plan" className="text-sm font-semibold text-teal-700 hover:text-teal-800">
                <LocalizedText text="Care plan" />
              </Link>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              <LocalizedText text="Reminders use care-plan due dates; MediAssist does not send notifications." />
            </p>
            {reminders.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No reminders with a due date yet." />
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {reminders.slice(0, 5).map((task) => {
                  const dueAt = task.dueAt;
                  const overdue = dueAt < now;
                  return (
                    <li key={task.id} className="rounded-xl border border-slate-100 p-3">
                      <p className="font-medium text-slate-900">{task.title}</p>
                      <p className={`mt-1 text-xs ${overdue ? "font-semibold text-rose-700" : "text-slate-500"}`}>
                        <LocalizedText text={overdue ? "Overdue" : "Due"} /> · {formatDate(dueAt)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900"><LocalizedText text="Prescriptions and medical reports" /></h2>
              <Link href="/health-records" className="text-sm font-semibold text-teal-700 hover:text-teal-800">
                <LocalizedText text="View all records" />
              </Link>
            </div>
            {records.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No health records uploaded yet." />
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {records.slice(0, 5).map((record) => (
                  <li key={record.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{record.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <LocalizedText text={recordLabels[record.category] || "Health record"} /> · {formatDate(record.createdAt)}
                      </p>
                    </div>
                    <a
                      href={`/api/health-records/${encodeURIComponent(record.id)}`}
                      className="shrink-0 rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                    >
                      <LocalizedText text="Open record" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-slate-900"><LocalizedText text="Recent health activities" /></h2>
            {recentActivities.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No recent health activity yet." />
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {recentActivities.map((activity) => (
                  <li key={activity.id} className="flex items-start gap-3">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{activity.title}</p>
                      <p className="text-xs text-slate-500">
                        <LocalizedText text={activity.label} /> · {formatDate(activity.date)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <h2 id="health-activity-chart-title" className="text-lg font-bold text-slate-900">
              <LocalizedText text="Recorded activity over the last six months" />
            </h2>
            {maxMonthlyActivity === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <LocalizedText text="No recorded activity in this period." />
              </p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap gap-x-3 gap-y-2">
                  {activityKinds.map((kind) => (
                    <span key={kind.key} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                      <span className={`h-2.5 w-2.5 rounded-sm ${kind.color}`} aria-hidden="true" />
                      <LocalizedText text={kind.label} />
                    </span>
                  ))}
                </div>
                <div
                  role="group"
                  aria-labelledby="health-activity-chart-title"
                  className="mt-4 grid grid-cols-6 gap-2"
                >
                  {activityMonths.map((month) => {
                    const total = Object.values(month.counts).reduce((sum, count) => sum + count, 0);
                    return (
                      <div key={month.key} className="min-w-0 text-center">
                        <p className="sr-only">
                          {month.label}:{" "}
                          {activityKinds
                            .map((kind) => `${kind.label} ${month.counts[kind.key]}`)
                            .join(", ")}
                        </p>
                        <p className="mb-1 text-xs font-medium text-slate-700">{total}</p>
                        <div className="flex h-28 items-end justify-center rounded-t-md bg-slate-50">
                          <div className="flex h-full w-7 flex-col justify-end overflow-hidden rounded-t-md">
                            {activityKinds.map((kind) => {
                              const count = month.counts[kind.key];
                              return count > 0 ? (
                                <span
                                  key={kind.key}
                                  className={`block w-full shrink-0 ${kind.color}`}
                                  style={{ height: `${(count / maxMonthlyActivity) * 100}%` }}
                                />
                              ) : null;
                            })}
                          </div>
                        </div>
                        <p className="mt-2 truncate text-[11px] text-slate-500">{month.label}</p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
