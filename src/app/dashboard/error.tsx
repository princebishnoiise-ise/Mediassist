"use client";

import Link from "next/link";
import { LocalizedText } from "@/lib/site-language";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-card" role="alert">
      <h1 className="text-2xl font-bold text-slate-900">
        <LocalizedText text="Your dashboard could not be loaded" />
      </h1>
      <p className="mt-2 text-slate-600">
        <LocalizedText text="Please try again. Your saved health information has not been changed." />
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <LocalizedText text="Try again" />
        </button>
        <Link href="/" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <LocalizedText text="Return home" />
        </Link>
      </div>
    </section>
  );
}
