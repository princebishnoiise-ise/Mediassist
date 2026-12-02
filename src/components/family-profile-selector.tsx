"use client";

import { useEffect, useState } from "react";
import type { FamilyProfilePermission } from "@/lib/family-access";
import { useSiteLanguage } from "@/lib/site-language";

type FamilyProfileOption = {
  id: string;
  name: string;
  relationship: string;
  archived: boolean;
  canManage: boolean;
};

async function getError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "Could not load family profiles.";
}

export function FamilyProfileSelector({
  permission,
  value,
  onChange,
  label = "Viewing health for",
  disabled = false,
}: {
  permission: FamilyProfilePermission;
  value: string;
  onChange: (profileId: string, canManage?: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  const { t } = useSiteLanguage();
  const [profiles, setProfiles] = useState<FamilyProfileOption[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch(`/api/family-profiles?permission=${encodeURIComponent(permission)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(await getError(response));
        return response.json() as Promise<{ profiles: FamilyProfileOption[] }>;
      })
      .then((data) => {
        if (active) setProfiles(data.profiles);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load family profiles.");
      });
    return () => {
      active = false;
    };
  }, [permission]);

  const selectedProfileExists = profiles.some((profile) => profile.id === value);
  return (
    <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-3">
      <label className="block text-sm font-semibold text-slate-800">
        {t(label)}
        <select
          value={value}
          disabled={disabled}
          onChange={(event) => {
            const profileId = event.target.value;
            const profile = profiles.find((item) => item.id === profileId);
            onChange(profileId, !profileId || !!profile?.canManage);
          }}
          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal"
        >
          <option value="">{t("My health")}</option>
          {value && !selectedProfileExists && (
            <option value={value} disabled>{t("Profile unavailable or access revoked")}</option>
          )}
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.name} ({t(profile.relationship)}){profile.archived ? ` · ${t("Archived")}` : ""}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-1 text-xs text-slate-600">{t("Information shown below belongs only to the selected profile.")}</p>
      {error && <p role="alert" className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
