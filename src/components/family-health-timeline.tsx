"use client";

import { useEffect, useState } from "react";
import { FamilyProfileSelector } from "@/components/family-profile-selector";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";

type TimelineEvent = {
  id: string;
  category: string;
  title: string;
  occurredAt: string;
};

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "Could not load this family timeline.";
}

export function FamilyHealthTimeline() {
  const { language, t } = useSiteLanguage();
  const [profileId, setProfileId] = useState("");
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profileId) {
      setEvents([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    void fetch(`/api/family-profiles/${encodeURIComponent(profileId)}/timeline`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        return response.json() as Promise<{ events: TimelineEvent[] }>;
      })
      .then((data) => {
        if (active) setEvents(data.events);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load this family timeline.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId]);

  return (
    <section className="space-y-4 rounded-2xl border border-sky-100 bg-white p-5 shadow-card">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t("Family health timeline")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("Only information allowed by that member's separate permissions is shown.")}</p>
      </div>
      <FamilyProfileSelector
        permission="timeline.view"
        value={profileId}
        onChange={setProfileId}
        label={t("View timeline for")}
      />
      {!profileId && <p className="text-sm text-slate-600">{t("Select an authorized family profile to view its timeline.")}</p>}
      {loading && <p role="status" className="text-sm text-slate-600">{t("Loading timeline…")}</p>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {profileId && !loading && !error && events.length === 0 && <p className="text-sm text-slate-600">{t("No timeline activity is available under the permissions granted.")}</p>}
      {events.length > 0 && (
        <ol className="divide-y divide-slate-100">
          {events.map((event) => (
            <li key={event.id} className="flex flex-wrap justify-between gap-2 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{t(event.category)}</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{event.title}</p>
              </div>
              <time className="text-xs text-slate-500">{new Intl.DateTimeFormat(getSiteLocale(language), { dateStyle: "medium" }).format(new Date(event.occurredAt))}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
