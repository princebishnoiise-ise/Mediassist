"use client";

import {
  CalendarCheck,
  CheckCircle2,
  HeartPulse,
  Sparkles,
  ShieldCheck,
  Stethoscope,
  Video,
} from "lucide-react";
import { useSiteLanguage } from "@/lib/site-language";

const steps = [
  {
    number: "01",
    title: "Tell us how you feel",
    description: "Get general health information from our AI assistant, available in five languages.",
    detail: "Start with a symptom",
    icon: Sparkles,
  },
  {
    number: "02",
    title: "Find the right doctor",
    description: "Explore doctors by specialty, location, consultation mode, and availability.",
    detail: "Verified doctor profiles",
    icon: Stethoscope,
  },
  {
    number: "03",
    title: "Book care that suits you",
    description: "Choose an open time slot for an in-clinic or video consultation.",
    detail: "Simple, secure booking",
    icon: CalendarCheck,
  },
];

export default function HomePage() {
  const { t } = useSiteLanguage();

  return (
    <div className="pb-8 pt-2">
      <section
        aria-label={t("MediAssist")}
        className="flex min-h-[30rem] items-center justify-end overflow-hidden rounded-[2rem] border border-blue-900/10 px-5 py-8 shadow-card sm:min-h-[34rem] sm:px-10 lg:px-14"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 22%, rgba(147, 197, 253, 0.42), transparent 30%), radial-gradient(circle at 74% 100%, rgba(14, 116, 212, 0.58), transparent 44%), linear-gradient(135deg, #082f6b 0%, #0755a3 52%, #1685d4 100%)",
        }}
      >
        <div className="w-full max-w-sm space-y-4 rounded-[1.75rem] border border-white/70 bg-white/95 p-5 shadow-xl shadow-blue-950/20 backdrop-blur sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-100 text-blue-700">
              <HeartPulse className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-slate-900">{t("Your care, connected")}</p>
              <p className="text-xs text-slate-500">{t("Support for every step of your health journey")}</p>
            </div>
          </div>
          {[
            { title: "Find the right specialist", detail: "Explore doctors and available appointments", icon: Stethoscope },
            { title: "Care from wherever you are", detail: "Connect with a doctor by video", icon: Video },
            { title: "Keep your health organized", detail: "Appointments, records, and care plans together", icon: ShieldCheck },
          ].map(({ title, detail, icon: Icon }) => (
            <div key={title} className="flex items-start gap-3 rounded-xl bg-slate-50/80 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-blue-700 shadow-sm">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-800">{t(title)}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-500">{t(detail)}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs font-medium text-blue-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {t("Trusted care, made easier to reach")}
          </div>
        </div>
      </section>

      <section className="space-y-7">
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-800">
            {t("How it works")}
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {t("A clearer path to care")}
          </h2>
          <p className="text-sm leading-6 text-slate-600 sm:text-base">
            {t("From your first question to your consultation, getting started takes just a few simple steps.")}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map(({ number, title, description, detail, icon: Icon }) => (
            <article
              key={number}
              className="group rounded-2xl border border-slate-100 bg-white p-6 shadow-card transition duration-200 hover:-translate-y-1 hover:border-blue-100"
            >
              <div className="mb-5 flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-sm font-extrabold text-blue-800 ring-1 ring-blue-100">
                  {number}
                </span>
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-700">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">{t(title)}</h3>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{t(description)}</p>
              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs font-semibold text-blue-800">
                <CheckCircle2 className="h-4 w-4" /> {t(detail)}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
