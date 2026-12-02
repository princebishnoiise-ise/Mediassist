import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptHealthRecord } from "@/lib/health-record-encryption";
import { getFamilyProfileAccess } from "@/lib/family-access";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ recordId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { recordId } = await params;
  const record = await prisma.healthRecord.findFirst({
    where: { id: recordId },
  });
  if (
    !record ||
    (record.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, record.familyProfileId, "records.view")
      : record.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  try {
    const bytes = decryptHealthRecord(
      Buffer.from(record.encryptedData),
      Buffer.from(record.iv),
      Buffer.from(record.authTag),
    );
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": record.mimeType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(record.originalName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch (error) {
    console.error("Could not decrypt health record:", error);
    return NextResponse.json({ error: "This record could not be opened." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ recordId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { recordId } = await params;
  const record = await prisma.healthRecord.findUnique({
    where: { id: recordId },
    select: { id: true, userId: true, familyProfileId: true },
  });
  if (
    !record ||
    (record.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, record.familyProfileId, "records.manage")
      : record.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }
  await prisma.healthRecord.delete({ where: { id: record.id } });
  return NextResponse.json({ ok: true });
}
