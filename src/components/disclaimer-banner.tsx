"use client";

import { useSiteLanguage } from "@/lib/site-language";

export function DisclaimerBanner() {
  const { t } = useSiteLanguage();
  const disclaimer =
    "MediAssist is for general health information only. It does not diagnose, prescribe, or replace a licensed medical professional. Always consult a qualified doctor for personal medical advice. In an emergency, call 108 or 112.";
  const demoNotice =
    "Public demo only — doctor listings are sample data, payments are test-only, and you must not enter real health information.";

  return (
    <div className="overflow-hidden border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="disclaimer-marquee flex w-max gap-16 py-1.5 text-xs font-medium">
        {[disclaimer, demoNotice, disclaimer, demoNotice].map((notice, i) => (
          <p key={`${i}-${notice}`} className="px-4">
            {t(notice)}
          </p>
        ))}
      </div>
    </div>
  );
}
