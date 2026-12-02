import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getNextAppointmentDate } from "@/lib/appointment-schedule";
import { ensureDoctorsSeeded } from "../../../../prisma/seed";

const SAMPLE_RATINGS: Record<string, number> = {
  "Dr. Aisha Khan": 4.8,
  "Dr. Ananya Sharma": 4.9,
  "Dr. Arjun Desai": 4.7,
  "Dr. Kabir Malhotra": 4.8,
  "Dr. Kavya Hegde": 4.7,
  "Dr. Lakshmi Rao": 4.9,
  "Dr. Meera Joshi": 4.8,
  "Dr. Nandini Krishnan": 4.7,
  "Dr. Priya Nair": 4.9,
  "Dr. Rahul Verma": 4.8,
  "Dr. Rohan Iyer": 4.9,
  "Dr. Sameer Patel": 4.7,
  "Dr. Sneha Kapoor": 4.8,
  "Dr. Suresh Menon": 4.9,
  "Dr. Vikram Reddy": 4.8,
};

export async function GET(request: Request) {
  await ensureDoctorsSeeded(prisma);

  const { searchParams } = new URL(request.url);
  const city = searchParams.get("city") || "";
  const locality = searchParams.get("locality") || "";
  const specialty = searchParams.get("specialty") || "";
  const videoOnly = searchParams.get("video") === "1";

  const session = await auth();
  let preferredCity = city;
  let preferredLocality = locality;

  if (!city && session?.user?.id) {
    const profile = await prisma.healthProfile.findUnique({
      where: { userId: session.user.id },
    });
    if (profile) {
      preferredCity = profile.city;
      preferredLocality = locality || profile.locality;
    }
  }

  const doctors = await prisma.doctor.findMany({
    where: {
      ...(preferredCity ? { city: preferredCity } : {}),
      ...(specialty ? { specialty } : {}),
      ...(videoOnly ? { videoAvailable: true } : {}),
    },
    include: {
      slots: {
        where: {
          booked: false,
          OR: [{ reservedUntil: null }, { reservedUntil: { lte: new Date() } }],
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const ranked = [...doctors].sort((a, b) => {
    const aLocal = preferredLocality && a.locality === preferredLocality ? 0 : 1;
    const bLocal = preferredLocality && b.locality === preferredLocality ? 0 : 1;
    return aLocal - bLocal;
  });

  return NextResponse.json({
    doctors: ranked.map((doctor) => ({
      ...doctor,
      slots: doctor.slots.filter((slot) => getNextAppointmentDate(slot.day, slot.time) !== null),
      rating: SAMPLE_RATINGS[doctor.name] ?? 4.7,
    })),
    filters: { city: preferredCity, locality: preferredLocality },
  });
}
