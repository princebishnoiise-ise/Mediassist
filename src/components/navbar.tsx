"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { HeartPulse, Menu, X } from "lucide-react";
import { useState } from "react";
import { SiteLanguageSelect, useSiteLanguage } from "@/lib/site-language";

const primaryLinks = [
  { href: "/doctors", label: "Find Doctors" },
  { href: "/consult", label: "Video Consult" },
  { href: "/bookings", label: "My Bookings" },
  { href: "/diagnostics", label: "Diagnostics" },
];

const secondaryLinks = [
  { href: "/articles", label: "Health Articles" },
  { href: "/dashboard", label: "Health Dashboard", requiresSession: true },
  { href: "/family", label: "Family health", requiresSession: true },
  { href: "/health-records", label: "My health records", requiresSession: true },
  { href: "/report-analyzer", label: "AI report analyzer", requiresSession: true },
  { href: "/care-plan", label: "Care plan", requiresSession: true },
  { href: "/medications", label: "Medication reminders", requiresSession: true },
  { href: "/doctor/consultations", label: "Clinician consultations", requiresSession: true },
];

export function Navbar() {
  const { t } = useSiteLanguage();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);

  const availableSecondaryLinks = secondaryLinks.filter(
    (link) => !link.requiresSession || session?.user,
  );

  return (
    <header className="sticky top-0 z-40 border-b border-blue-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-blue-700">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white shadow-card">
            <HeartPulse className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-800">
            Medi<span className="text-blue-700">Assist</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {primaryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition ${
                pathname.startsWith(link.href) ? "text-blue-700" : "text-slate-600 hover:text-blue-700"
              }`}
            >
              {t(link.label)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <SiteLanguageSelect className="max-w-32 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700" />
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMenu((value) => !value);
                setProfileMenu(false);
              }}
              aria-label={t("Open more options")}
              aria-expanded={menu}
              className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            >
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            {menu && (
              <div className="absolute right-0 mt-2 max-h-[70vh] w-60 overflow-y-auto rounded-xl border border-slate-100 bg-white p-2 shadow-card">
                {availableSecondaryLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                    onClick={() => setMenu(false)}
                  >
                    {t(link.label)}
                  </Link>
                ))}
              </div>
            )}
          </div>
          {status === "loading" ? (
            <div className="h-9 w-28 animate-pulse rounded-full bg-slate-100" />
          ) : session?.user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenu((value) => !value);
                  setMenu(false);
                }}
                aria-expanded={profileMenu}
                className="flex items-center gap-2 rounded-full border border-blue-100 bg-white px-2 py-1 pr-3 text-sm font-medium text-slate-700 shadow-sm"
              >
                {session.user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={session.user.image} alt="" className="h-7 w-7 rounded-full" />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-blue-700 text-xs text-white">
                    {session.user.name?.[0] || "U"}
                  </span>
                )}
                {t("Profile")}
              </button>
              {profileMenu && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-100 bg-white p-2 shadow-card">
                  <Link href="/profile" className="block rounded-lg px-3 py-2 text-sm hover:bg-blue-50" onClick={() => setProfileMenu(false)}>
                    {t("Health profile")}
                  </Link>
                  <button
                    className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
                    onClick={() => {
                      setProfileMenu(false);
                      signOut();
                    }}
                  >
                    {t("Sign out")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => signIn("google", { callbackUrl: "/onboarding" })}
              className="rounded-full bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-card hover:bg-blue-800"
            >
              {t("Sign in with Google")}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <SiteLanguageSelect className="max-w-28 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-700" />
          <button onClick={() => setOpen((v) => !v)} aria-label={t("Toggle menu")}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-2 border-t border-slate-100 px-4 py-3 md:hidden">
          {primaryLinks.map((link) => (
            <Link key={link.href} href={link.href} className="block py-1 text-sm font-semibold text-slate-800" onClick={() => setOpen(false)}>
              {t(link.label)}
            </Link>
          ))}
          <div className="my-2 border-t border-slate-100" />
          {availableSecondaryLinks.map((link) => (
            <Link key={link.href} href={link.href} className="block py-1 text-sm font-medium text-slate-600" onClick={() => setOpen(false)}>
              {t(link.label)}
            </Link>
          ))}
          {session?.user ? (
            <>
              <Link href="/profile" onClick={() => setOpen(false)} className="block py-1 text-sm">
                {t("Health profile")}
              </Link>
              <button onClick={() => signOut()} className="text-sm text-rose-700">
                {t("Sign out")}
              </button>
            </>
          ) : (
            <button onClick={() => signIn("google", { callbackUrl: "/onboarding" })} className="text-sm font-semibold text-blue-700">
              {t("Sign in with Google")}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
