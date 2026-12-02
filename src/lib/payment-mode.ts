export function isLocalDemoPaymentMode() {
  return process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_DEMO_PAYMENT_MODE === "true";
}

export function isPaymentConfirmed(status: string) {
  return status === "PAID" || (status === "DEMO_PAID" && isLocalDemoPaymentMode());
}
