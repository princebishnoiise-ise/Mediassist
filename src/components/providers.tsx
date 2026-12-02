"use client";

import { SessionProvider } from "next-auth/react";
import { ReactNode } from "react";
import { SiteLanguageProvider } from "@/lib/site-language";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <SiteLanguageProvider>{children}</SiteLanguageProvider>
    </SessionProvider>
  );
}
