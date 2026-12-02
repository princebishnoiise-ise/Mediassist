"use client";

import { PhoneCall, ShieldAlert } from "lucide-react";
import { useSiteLanguage } from "@/lib/site-language";

export function EmergencyStrip() {
  const { t } = useSiteLanguage();
  return (
    <div className="bg-rose-700 text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <ShieldAlert className="h-4 w-4" />
          {t("Medical emergency? Call immediately — this site cannot provide emergency care.")}
        </p>
        <div className="flex items-center gap-4 font-semibold tracking-wide">
          <a href="tel:108" className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">
            <PhoneCall className="h-3.5 w-3.5" /> {t("108 Ambulance")}
          </a>
          <a href="tel:112" className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">
            <PhoneCall className="h-3.5 w-3.5" /> {t("112 Emergency")}
          </a>
        </div>
      </div>
    </div>
  );
}
