"use client";

import { FormEvent, useState } from "react";
import Script from "next/script";
import { X } from "lucide-react";
import { useSiteLanguage } from "@/lib/site-language";
import { isDemoPaymentMode } from "@/lib/payment-mode";
import { formatSlotDay } from "@/lib/appointment-schedule";

export type CheckoutDoctor = {
  id: string;
  name: string;
  specialty: string;
  hospital: string;
  fee: number;
  phone: string;
  email: string;
};

export type BookingReceipt = {
  bookingId: string;
  type: "IN_CLINIC" | "VIDEO";
  slotDay: string;
  slotTime: string;
  fee: number;
  totalPaid: number;
  paymentId: string;
  paymentMethod: string;
  paymentStatus: string;
  meetingLink: string | null;
  doctor: Pick<CheckoutDoctor, "name" | "specialty" | "hospital">;
};

type CheckoutProps = {
  doctor: CheckoutDoctor;
  type: "IN_CLINIC" | "VIDEO";
  slotDay: string;
  slotTime: string;
  familyProfileId?: string;
  onClose: () => void;
  onBooked: (appointment: BookingReceipt) => void;
};

async function responseError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

export function CheckoutModal({
  doctor,
  type,
  slotDay,
  slotTime,
  familyProfileId = "",
  onClose,
  onBooked,
}: CheckoutProps) {
  const { t } = useSiteLanguage();
  const [busy, setBusy] = useState(false);
  const [checkoutReady, setCheckoutReady] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);
  const [error, setError] = useState("");
  const [demoMethod, setDemoMethod] = useState<"DEMO_CARD" | "DEMO_UPI">("DEMO_CARD");

  const gst = Math.round(doctor.fee * 0.05);
  const total = doctor.fee + gst;
  const demoMode = isDemoPaymentMode();
  const publicKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  const testKeyConfigured = publicKeyId.startsWith("rzp_test_");

  async function createBooking(payment: { paymentId: string; amount: number; method: string }) {
    const bookingResponse = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doctorId: doctor.id,
        type,
        slotDay,
        slotTime,
        paymentId: payment.paymentId,
        familyProfileId,
      }),
    });
    if (!bookingResponse.ok) throw new Error(await responseError(bookingResponse));
    const data = (await bookingResponse.json()) as { appointment: BookingReceipt };
    onBooked({
      ...data.appointment,
      totalPaid: payment.amount,
      paymentId: payment.paymentId,
      paymentMethod: payment.method,
    });
  }

  async function completePayment(response: RazorpayCheckoutResponse) {
    const verifyResponse = await fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(response),
    });
    if (!verifyResponse.ok) throw new Error(await responseError(verifyResponse));
    const payment = (await verifyResponse.json()) as { paymentId: string; amount: number; method: string };
    await createBooking(payment);
  }

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (demoMode) {
        const demoResponse = await fetch("/api/payments/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ doctorId: doctor.id, type, slotDay, slotTime, method: demoMethod, familyProfileId }),
        });
        if (!demoResponse.ok) throw new Error(await responseError(demoResponse));
        const payment = (await demoResponse.json()) as { paymentId: string; amount: number; method: string };
        await createBooking(payment);
        setBusy(false);
        return;
      }

      if (!window.Razorpay) {
        throw new Error("Razorpay Checkout did not load. Check your connection and try again.");
      }

      const orderResponse = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doctorId: doctor.id, type, slotDay, slotTime, familyProfileId }),
      });
      if (!orderResponse.ok) throw new Error(await responseError(orderResponse));
      const order = (await orderResponse.json()) as {
        orderId: string;
        keyId: string;
        amount: number;
        currency: string;
        mode: "TEST";
      };
      if (order.mode !== "TEST" || order.keyId !== publicKeyId) {
        throw new Error("Checkout is not configured with matching Razorpay test credentials.");
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "MediAssist",
        description: `${doctor.name} · ${type === "VIDEO" ? "Video consultation" : "In-clinic visit"}`,
        order_id: order.orderId,
        modal: { ondismiss: () => setBusy(false) },
        handler: async (paymentResponse) => {
          try {
            await completePayment(paymentResponse);
          } catch (completionError) {
            setError(completionError instanceof Error ? completionError.message : "Could not confirm payment and booking.");
          } finally {
            setBusy(false);
          }
        },
      });
      checkout.on("payment.failed", (failure) => {
        setError(failure.error?.description || "The Razorpay test payment failed. You can try again.");
        setBusy(false);
      });
      setBusy(false);
      checkout.open();
      setBusy(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not start Razorpay Checkout.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
      {!demoMode && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
          onReady={() => setCheckoutReady(true)}
          onError={() => setScriptFailed(true)}
        />
      )}
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-card">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{t("Checkout")}</p>
            <h2 className="text-xl font-semibold text-slate-800">{t("Pay consultation fee")}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Close dialog")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-teal-50 p-4 text-sm">
          <p className="font-semibold text-slate-800">{doctor.name}</p>
          <p>{doctor.specialty} · {doctor.hospital}</p>
          <p>{t(type === "VIDEO" ? "Video consultation" : "In-clinic visit")} · {t(formatSlotDay(slotDay))} {slotTime}</p>
        </div>

        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><dt>{t("Consultation")}</dt><dd>₹{doctor.fee}</dd></div>
          <div className="flex justify-between text-slate-500"><dt>{t("Platform / GST (5%)")}</dt><dd>₹{gst}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-semibold"><dt>{t("Total (INR)")}</dt><dd>₹{total}</dd></div>
        </dl>

        <form className="mt-5 space-y-3" onSubmit={pay}>
          {demoMode ? (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              <p className="font-semibold">Demo payment only — no gateway is contacted and no money is charged.</p>
              <div role="group" aria-label="Demo payment method" className="flex gap-2">
                <button
                  type="button"
                  aria-pressed={demoMethod === "DEMO_CARD"}
                  onClick={() => setDemoMethod("DEMO_CARD")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${demoMethod === "DEMO_CARD" ? "border-teal-600 bg-teal-50 text-teal-800" : "border-slate-200 bg-white text-slate-600"}`}
                >
                  Test card
                </button>
                <button
                  type="button"
                  aria-pressed={demoMethod === "DEMO_UPI"}
                  onClick={() => setDemoMethod("DEMO_UPI")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${demoMethod === "DEMO_UPI" ? "border-teal-600 bg-teal-50 text-teal-800" : "border-slate-200 bg-white text-slate-600"}`}
                >
                  Test UPI
                </button>
              </div>
              {demoMethod === "DEMO_CARD" ? (
                <p>Demo card details: 4111 1111 1111 1111 · expiry 12/30 · CVV 123</p>
              ) : (
                <p>Demo UPI ID: success@demo</p>
              )}
              <p className="text-xs">These are display-only demo values; no card or UPI details are collected or sent.</p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                Razorpay Test Mode only. Use Razorpay’s test instruments; no real payment will be charged.
              </div>
              {scriptFailed && <p role="alert" className="text-sm text-rose-700">Could not load Razorpay Checkout. Check your internet connection.</p>}
              {!testKeyConfigured && <p role="alert" className="text-sm text-rose-700">Add a Razorpay `rzp_test_` key ID to the local environment to continue.</p>}
            </>
          )}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={busy || (!demoMode && (!checkoutReady || scriptFailed || !testKeyConfigured))}
            className="w-full rounded-xl bg-teal-700 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? "Processing demo booking…"
              : demoMode
                ? `Simulate ${demoMethod === "DEMO_CARD" ? "Test Card" : "Test UPI"} · ₹${total}`
                : `Open Test Checkout · ₹${total}`}
          </button>
        </form>
        <p className="mt-3 text-center text-xs text-slate-500">
          {demoMode ? "Demo mode only. Never enter real payment details." : "Test-mode only. Never enter real card or UPI details."}
        </p>
      </div>
    </div>
  );
}
