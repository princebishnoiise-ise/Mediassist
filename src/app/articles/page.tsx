"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { articles, ARTICLE_CATEGORIES, MEDICAL_AUTHORITIES } from "@/lib/articles";
import { ExternalLink, Search } from "lucide-react";
import { useSiteLanguage } from "@/lib/site-language";

export default function ArticlesPage() {
  const { t } = useSiteLanguage();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      const matchesCat = cat === "All" || a.category === cat;
      const hay = `${a.title} ${a.summary} ${a.category} ${a.guide.symptoms.join(" ")} ${a.guide.whenToSeeDoctor.join(" ")} ${a.guide.prevention.join(" ")}`.toLowerCase();
      return matchesCat && hay.includes(q.toLowerCase());
    });
  }, [q, cat]);

  return (
    <div>
      <h1 className="text-3xl font-semibold text-slate-800">{t("Health & medical library")}</h1>
      <p className="mt-1 text-slate-600">
        {t("Easy-to-read articles on common conditions, with citations to WHO, CDC, Mayo Clinic, and ICMR. Not a diagnosis.")}
      </p>

      <div className="relative mt-6">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("Search articles")}
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 shadow-sm"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {ARTICLE_CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${cat === c ? "bg-teal-600 text-white" : "bg-white text-slate-600 shadow-sm"}`}
          >
            {t(c)}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {filtered.map((a) => (
          <Link key={a.slug} href={`/articles/${a.slug}`} className="rounded-2xl bg-white p-5 shadow-card transition hover:-translate-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{t(a.category)}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-800">{a.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{a.summary}</p>
            <p className="mt-3 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{a.readMinutes} {t("min read")}</p>
          </Link>
        ))}
      </div>
      {filtered.length === 0 && (
        <p className="mt-6 rounded-2xl bg-white p-6 text-center text-sm text-slate-600">{t("No articles found. Try a different search or category.")}</p>
      )}

      <section className="mt-10 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-800">{t("Trusted medical references")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("Explore guidance from established public-health and medical organizations.")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MEDICAL_AUTHORITIES.map((authority) => (
            <a key={authority.name} href={authority.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-200 p-3 transition hover:border-teal-300 hover:bg-teal-50">
              <span className="flex items-center justify-between font-semibold text-teal-800">
                {authority.name}<ExternalLink className="h-4 w-4" />
              </span>
              <span className="mt-1 block text-xs text-slate-500">{t(authority.description)}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
