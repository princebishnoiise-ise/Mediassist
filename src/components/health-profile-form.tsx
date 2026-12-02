"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { BLOOD_GROUPS, CITIES, CITY_LOCALITIES, CONDITIONS, GENDERS } from "@/lib/cities";
import { useSiteLanguage } from "@/lib/site-language";

export type ProfileValues = {
  fullName: string;
  age: number | "";
  gender: string;
  bloodGroup: string;
  city: string;
  locality: string;
  conditions: string;
  allergies: string;
  medications: string;
};

const empty: ProfileValues = {
  fullName: "",
  age: "",
  gender: "",
  bloodGroup: "",
  city: "Bengaluru",
  locality: "Indiranagar",
  conditions: "None",
  allergies: "",
  medications: "",
};

export function HealthProfileForm({
  initial,
  title = "Complete your health profile",
}: {
  initial?: Partial<ProfileValues>;
  title?: string;
}) {
  const router = useRouter();
  const { t } = useSiteLanguage();
  const [values, setValues] = useState<ProfileValues>({ ...empty, ...initial });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const localities = CITY_LOCALITIES[values.city] || [];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(t(data.error || "Could not save profile."));
        return;
      }
      router.push("/doctors");
      router.refresh();
    } catch (requestError) {
      console.error("Could not save the health profile:", requestError);
      setError(t("Could not save your profile. Check your connection and try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl space-y-5 rounded-2xl bg-white p-6 shadow-card">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800">{t(title)}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {t("Required after first Google sign-in so we can match nearby doctors. Stored securely and linked to your account.")}
        </p>
      </div>

      <label className="block text-sm font-medium">
        {t("Full name")}
        <input
          required
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
          value={values.fullName}
          onChange={(e) => setValues({ ...values, fullName: e.target.value })}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-medium">
          {t("Age")}
          <input
            required
            type="number"
            min={1}
            max={120}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
            value={values.age}
            onChange={(e) => setValues({ ...values, age: e.target.value ? Number(e.target.value) : "" })}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("Gender")}
          <select
            required
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
            value={values.gender}
            onChange={(e) => setValues({ ...values, gender: e.target.value })}
          >
            <option value="">{t("Select")}</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>{t(g)}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {t("Blood group")}
          <select
            required
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
            value={values.bloodGroup}
            onChange={(e) => setValues({ ...values, bloodGroup: e.target.value })}
          >
            <option value="">{t("Select")}</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          {t("City")}
          <select
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
            value={values.city}
            onChange={(e) => {
              const city = e.target.value;
              setValues({ ...values, city, locality: CITY_LOCALITIES[city]?.[0] || "" });
            }}
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>{t(c)}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {t("Locality")}
          <select
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
            value={values.locality}
            onChange={(e) => setValues({ ...values, locality: e.target.value })}
          >
            {localities.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-slate-500">{t("Examples: Indiranagar, Bengaluru · Bandra, Mumbai · Koramangala, Bengaluru")}</p>

      <label className="block text-sm font-medium">
        {t("Existing medical conditions")}
        <select
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
          value={values.conditions}
          onChange={(e) => setValues({ ...values, conditions: e.target.value })}
        >
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>{t(c)}</option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-medium">
        {t("Allergies")}
        <textarea
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
          placeholder={t("e.g. Penicillin, peanuts, none")}
          value={values.allergies}
          onChange={(e) => setValues({ ...values, allergies: e.target.value })}
        />
      </label>

      <label className="block text-sm font-medium">
        {t("Current medications")}
        <textarea
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
          placeholder={t("List medicines you currently take, or None")}
          value={values.medications}
          onChange={(e) => setValues({ ...values, medications: e.target.value })}
        />
      </label>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <button
        disabled={saving}
        className="w-full rounded-xl bg-teal-600 py-3 font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
      >
        {saving ? t("Saving…") : t("Save health profile")}
      </button>
    </form>
  );
}
