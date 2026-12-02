"use client";

import { useSiteLanguage } from "@/lib/site-language";

export function SiteFooter() {
  const { t } = useSiteLanguage();
  return (
    <footer className="border-t border-slate-200 bg-white py-8 text-center text-sm text-slate-500">
      {t("MediAssist · General information only · Emergencies: 108 / 112 · Sources: WHO, CDC, Mayo Clinic, ICMR")}
    </footer>
  );
}
