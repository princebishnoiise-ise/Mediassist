"use client";

import { signIn } from "next-auth/react";

export function DoctorSignInButton() {
  return (
    <button
      type="button"
      onClick={() => void signIn("google", { callbackUrl: "/doctor/consultations" })}
      className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
    >
      Sign in with Google
    </button>
  );
}
