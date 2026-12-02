import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HealthProfileForm } from "@/components/health-profile-form";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const existing = await prisma.healthProfile.findUnique({ where: { userId: session.user.id } });

  return (
    <HealthProfileForm
      title={existing ? "Update your health profile" : "Health profile onboarding"}
      initial={
        existing
          ? {
              fullName: existing.fullName,
              age: existing.age,
              gender: existing.gender,
              bloodGroup: existing.bloodGroup,
              city: existing.city,
              locality: existing.locality,
              conditions: existing.conditions,
              allergies: existing.allergies,
              medications: existing.medications,
            }
          : { fullName: session.user.name || "" }
      }
    />
  );
}
