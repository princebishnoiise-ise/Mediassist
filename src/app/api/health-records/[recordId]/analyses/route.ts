import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFamilyProfileAccess } from "@/lib/family-access";
import { decryptHealthRecord, encryptHealthRecord } from "@/lib/health-record-encryption";
import {
  determineRangeStatus,
  isMedicalReportAnalysis,
  MedicalReportAnalysis,
} from "@/lib/medical-report-analysis";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ recordId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { recordId } = await params;
  const record = await prisma.healthRecord.findFirst({
    where: { id: recordId },
    select: { id: true, userId: true, familyProfileId: true },
  });
  if (
    !record ||
    (record.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, record.familyProfileId, "records.view")
      : record.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const saved = await prisma.healthRecordAnalysis.findMany({
    where: record.familyProfileId ? { recordId } : { recordId, userId: session.user.id },
    select: { id: true, encryptedData: true, iv: true, authTag: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  try {
    const analyses = saved.map((item) => {
      const bytes = decryptHealthRecord(
        Buffer.from(item.encryptedData),
        Buffer.from(item.iv),
        Buffer.from(item.authTag),
      );
      const analysis: unknown = JSON.parse(bytes.toString("utf8"));
      if (!isMedicalReportAnalysis(analysis)) {
        throw new Error("Saved analysis has an unsupported format.");
      }
      return { id: item.id, createdAt: item.createdAt, analysis };
    });
    return NextResponse.json({ analyses }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not read saved health report analysis:", error);
    return NextResponse.json({ error: "Saved analysis could not be opened." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ recordId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 512 * 1024) {
    return NextResponse.json({ error: "Analysis is too large to save." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid saved analysis." }, { status: 400 });
  }
  const analysisValue = body && typeof body === "object" ? (body as Record<string, unknown>).analysis : undefined;
  if (!isMedicalReportAnalysis(analysisValue)) {
    return NextResponse.json({ error: "The analysis has an invalid format." }, { status: 400 });
  }

  const { recordId } = await params;
  const record = await prisma.healthRecord.findFirst({
    where: { id: recordId },
    select: { id: true, userId: true, familyProfileId: true },
  });
  if (
    !record ||
    (record.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, record.familyProfileId, "records.manage")
      : record.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const analysis: MedicalReportAnalysis = analysisValue;
  const normalized = {
    ...analysis,
    results: analysis.results.map((result) => ({
      ...result,
      rangeStatus: determineRangeStatus(result.value, result.referenceRange, result.labFlag),
    })),
  };
  const serialized = JSON.stringify(normalized);
  if (serialized.length > 512 * 1024) {
    return NextResponse.json({ error: "Analysis is too large to save." }, { status: 413 });
  }

  try {
    const encrypted = encryptHealthRecord(Buffer.from(serialized, "utf8"));
    const saved = await prisma.healthRecordAnalysis.create({
      data: {
        userId: session.user.id,
        recordId,
        encryptedData: encrypted.encryptedData,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
      },
      select: { id: true, createdAt: true },
    });
    return NextResponse.json({ saved }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not save encrypted health report analysis:", error);
    return NextResponse.json({ error: "Analysis storage is unavailable on this server." }, { status: 503 });
  }
}
