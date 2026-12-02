import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CITIES, CITY_LOCALITIES } from "@/lib/cities";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await prisma.healthProfile.findUnique({
    where: { userId: session.user.id },
  });

  return NextResponse.json({ profile });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid profile data." }, { status: 400 });
  }

  const {
    fullName,
    age,
    gender,
    bloodGroup,
    city,
    locality,
    conditions,
    allergies,
    medications,
  } = body as Record<string, unknown>;

  const parsedAge = typeof age === "number" ? age : Number(age);
  if (
    typeof fullName !== "string" ||
    !fullName.trim() ||
    fullName.length > 120 ||
    !Number.isInteger(parsedAge) ||
    parsedAge < 1 ||
    parsedAge > 120 ||
    typeof gender !== "string" ||
    !gender ||
    typeof bloodGroup !== "string" ||
    !bloodGroup ||
    typeof city !== "string" ||
    !CITIES.includes(city) ||
    typeof locality !== "string" ||
    !CITY_LOCALITIES[city]?.includes(locality)
  ) {
    return NextResponse.json({ error: "Please complete all required fields." }, { status: 400 });
  }

  const optionalText = (value: unknown) => (typeof value === "string" ? value.slice(0, 2000) || "None" : "None");
  const profile = await prisma.healthProfile.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      fullName: fullName.trim(),
      age: parsedAge,
      gender,
      bloodGroup,
      city,
      locality,
      conditions: optionalText(conditions),
      allergies: optionalText(allergies),
      medications: optionalText(medications),
    },
    update: {
      fullName: fullName.trim(),
      age: parsedAge,
      gender,
      bloodGroup,
      city,
      locality,
      conditions: optionalText(conditions),
      allergies: optionalText(allergies),
      medications: optionalText(medications),
    },
  });

  return NextResponse.json({ profile });
}
