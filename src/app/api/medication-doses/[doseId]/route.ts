import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ doseId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid dose update." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !["TAKEN", "SKIPPED", "PENDING"].includes(String((body as Record<string, unknown>).status))) {
    return NextResponse.json({ error: "Choose taken, skipped, or pending." }, { status: 400 });
  }

  const { doseId } = await params;
  const status = (body as { status: "TAKEN" | "SKIPPED" | "PENDING" }).status;
  const dose = await prisma.medicationDose.findUnique({
    where: { id: doseId },
    select: { schedule: { select: { userId: true, familyProfileId: true } } },
  });
  if (
    !dose ||
    (dose.schedule.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, dose.schedule.familyProfileId, "medications.manage")
      : dose.schedule.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Medication dose not found." }, { status: 404 });
  }
  const result = await prisma.medicationDose.updateMany({
    where: { id: doseId },
    data: { status, recordedAt: status === "PENDING" ? null : new Date() },
  });
  if (!result.count) {
    return NextResponse.json({ error: "Medication dose not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
