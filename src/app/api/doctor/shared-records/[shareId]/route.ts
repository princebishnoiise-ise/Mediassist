import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptHealthRecord } from "@/lib/health-record-encryption";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { shareId } = await params;
  const share = await prisma.healthRecordShare.findFirst({
    where: {
      id: shareId,
      revokedAt: null,
      appointment: { doctor: { email: session.user.email } },
    },
    include: { record: true },
  });
  if (!share) {
    return NextResponse.json({ error: "Shared record not found." }, { status: 404 });
  }

  try {
    const bytes = decryptHealthRecord(
      Buffer.from(share.record.encryptedData),
      Buffer.from(share.record.iv),
      Buffer.from(share.record.authTag),
    );
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": share.record.mimeType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(share.record.originalName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch (error) {
    console.error("Could not decrypt shared health record:", error);
    return NextResponse.json({ error: "This record could not be opened." }, { status: 500 });
  }
}
