import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

class PaymentReservationError extends Error {}

function razorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const publicKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  if (
    process.env.RAZORPAY_TEST_MODE !== "true" ||
    !keyId.startsWith("rzp_test_") ||
    keyId !== publicKeyId ||
    !keySecret
  ) {
    return null;
  }
  return { keyId, keySecret };
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const credentials = razorpayCredentials();
  if (!credentials) {
    return NextResponse.json({ error: "Razorpay test mode is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payment verification request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid payment verification request." }, { status: 400 });
  }
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } =
    body as Record<string, unknown>;
  if (
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string" ||
    signature.length !== 64
  ) {
    return NextResponse.json({ error: "Razorpay returned incomplete payment details." }, { status: 400 });
  }

  const receipt = await prisma.paymentReceipt.findFirst({
    where: { orderId, userId: session.user.id, status: "PENDING" },
  });
  if (!receipt) {
    const alreadyVerified = await prisma.paymentReceipt.findFirst({
      where: { orderId, userId: session.user.id, paymentId, status: "PAID" },
      select: { paymentId: true, amount: true, method: true },
    });
    if (alreadyVerified) {
      return NextResponse.json({ ...alreadyVerified, status: "PAID" });
    }
    return NextResponse.json({ error: "Pending test order not found." }, { status: 404 });
  }

  const expectedSignature = createHmac("sha256", credentials.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const receivedSignature = Buffer.from(signature, "hex");
  if (
    receivedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
  }

  let providerResponse: Response;
  try {
    providerResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`,
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Razorpay test payment lookup failed:", error);
    return NextResponse.json({ error: "Could not confirm payment with Razorpay. Please retry." }, { status: 502 });
  }

  const providerPayment = (await providerResponse.json().catch(() => ({}))) as {
    id?: string;
    order_id?: string;
    amount?: number;
    currency?: string;
    status?: string;
    method?: string;
  };
  if (
    !providerResponse.ok ||
    providerPayment.id !== paymentId ||
    providerPayment.order_id !== orderId ||
    providerPayment.amount !== receipt.amount * 100 ||
    providerPayment.currency !== "INR" ||
    providerPayment.status !== "captured"
  ) {
    return NextResponse.json({ error: "Razorpay has not confirmed a captured test payment for this order." }, { status: 402 });
  }

  try {
    const verified = await prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findFirst({
        where: {
          id: receipt.slotId,
          booked: false,
          reservationId: receipt.id,
          reservedUntil: { gt: new Date() },
        },
        select: { id: true },
      });
      if (!slot) {
        throw new PaymentReservationError("The slot reservation expired. Please start checkout again.");
      }
      const updated = await tx.paymentReceipt.updateMany({
        where: { id: receipt.id, status: "PENDING", paymentId: null },
        data: {
          paymentId,
          method: providerPayment.method || "RAZORPAY_TEST",
          status: "PAID",
        },
      });
      if (updated.count !== 1) {
        throw new PaymentReservationError("This payment has already been processed.");
      }
      return tx.paymentReceipt.findUniqueOrThrow({
        where: { id: receipt.id },
        select: { paymentId: true, amount: true, method: true, status: true },
      });
    });
    return NextResponse.json(verified, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PaymentReservationError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
