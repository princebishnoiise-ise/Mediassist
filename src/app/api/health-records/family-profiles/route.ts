import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessFamilyProfile } from "@/lib/family-access";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profiles = await prisma.familyProfile.findMany({
    where: {
      OR: [
        { ownerUserId: session.user.id },
        { memberUserId: session.user.id },
      ],
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({
    profiles: profiles
      .filter((profile) => canAccessFamilyProfile(profile, session.user.id, "records.manage"))
      .map(({ id, name, relationship }) => ({ id, name, relationship })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ error: "Create and manage family profiles from Family Health." }, { status: 410 });
}
