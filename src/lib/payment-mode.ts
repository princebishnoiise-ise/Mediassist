export function isDemoPaymentMode() {
  return process.env.NEXT_PUBLIC_DEMO_PAYMENT_MODE === "true";
}

export function isPaymentConfirmed(status: string) {
  return status === "PAID" || (status === "DEMO_PAID" && isDemoPaymentMode());
}
