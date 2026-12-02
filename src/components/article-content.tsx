"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Article } from "@/lib/articles";
import { SITE_LANGUAGES, useSiteLanguage } from "@/lib/site-language";
import { useState } from "react";

type ArticleText = Pick<Article, "title" | "category" | "summary" | "body" | "guide">;

export function ArticleContent({ article }: { article: Article }) {
  const { t } = useSiteLanguage();
  const [articleLanguage, setArticleLanguage] = useState("en");
  const [text, setText] = useState<ArticleText>(article);
  const [cache, setCache] = useState<Record<string, ArticleText>>({ en: article });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function changeLanguage(language: string) {
    setError("");
    const cached = cache[language];
    if (cached) {
      setText(cached);
      setArticleLanguage(language);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/articles/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: article.slug, language }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: unknown };
      if (!response.ok) {
        const message =
          typeof data.error === "string"
            ? data.error
            : "Article translation is temporarily unavailable.";
        throw new Error(t(message));
      }
      const translated = data as ArticleText;
      setText(translated);
      setArticleLanguage(language);
      setCache((previous) => ({ ...previous, [language]: translated }));
    } catch (translationError) {
      console.error("Could not translate article:", translationError);
      setError(
        translationError instanceof Error
          ? translationError.message
          : t("Article translation is temporarily unavailable."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <article className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/articles" className="text-sm font-medium text-teal-700">
          ← {t("Library")}
        </Link>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
          {t("Article language")}
          <select
            aria-label={t("Article language")}
            value={articleLanguage}
            disabled={loading}
            onChange={(event) => void changeLanguage(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700"
          >
            {SITE_LANGUAGES.map((language) => (
              <option key={language.id} value={language.id}>{language.label}</option>
            ))}
          </select>
        </label>
      </div>
      {loading && <p role="status" className="mt-3 text-sm text-slate-500">{t("Translating article…")}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-teal-700">{text.category}</p>
      <h1 className="mt-1 text-3xl font-semibold text-slate-800">{text.title}</h1>
      <p className="mt-3 text-slate-600">{text.summary}</p>
      <p className="mt-2 text-xs text-amber-800">{t("Educational content only — not a personal medical opinion.")}</p>

      <section className="mt-6 grid gap-4 md:grid-cols-3" aria-label={t("Condition guide")}>
        {([
          ["Symptoms", text.guide.symptoms],
          ["When to See a Doctor", text.guide.whenToSeeDoctor],
          ["Prevention", text.guide.prevention],
        ] as const).map(([heading, items]) => (
          <div key={heading} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-slate-800">{t(heading)}</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
              {items.map((item) => <li key={item} className="flex gap-2"><span className="text-teal-700">•</span><span>{item}</span></li>)}
            </ul>
          </div>
        ))}
      </section>

      <div className="mt-8 space-y-8 rounded-2xl bg-white p-6 shadow-card md:p-10">
        {text.body.map((section, index) => (
          <section key={`${index}-${section.heading}`}>
            <h2 className="text-xl font-semibold text-slate-800">{section.heading}</h2>
            {section.paragraphs.map((paragraph, paragraphIndex) => (
              <p key={paragraphIndex} className="mt-3 leading-relaxed text-slate-600">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <h3 className="font-semibold text-slate-800">{t("Trusted sources")}</h3>
        <ul className="mt-3 space-y-2">
          {article.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-teal-800 hover:underline">
                {source.name} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
