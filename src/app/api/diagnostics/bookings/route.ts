import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profileId = new URL(request.url).searchParams.get("profileId") || "";
  if (profileId && !await getFamilyProfileAccess(session.user.id, profileId, "appointments.view")) {
    return NextResponse.json({ error: "Family profile not found or access is unavailable." }, { status: 404 });
  }
  const bookings = await prisma.diagnosticBooking.findMany({
    where: profileId
      ? { familyProfileId: profileId }
      : { userId: session.user.id, familyProfileId: null },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ bookings }, { headers: { "Cache-Control": "private, no-store" } });
}
