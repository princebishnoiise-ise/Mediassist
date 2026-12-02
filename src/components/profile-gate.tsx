"use client";

import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export function ProfileGate() {
  const { status } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status !== "authenticated") return;
    if (pathname.startsWith("/articles") || pathname === "/onboarding") return;
    if (pathname.startsWith("/doctor/consultations") || pathname.startsWith("/consult/")) return;

    fetch("/api/profile")
      .then((response) => {
        if (!response.ok) throw new Error(`Profile lookup failed (${response.status}).`);
        return response.json();
      })
      .then((data) => {
        if (!data.profile) router.replace("/onboarding");
      })
      .catch((error: unknown) => console.error("Could not check the health profile:", error));
  }, [status, pathname, router]);

  return null;
}
