import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { MedicationReminderManager } from "@/components/medication-reminder-manager";

export default async function MedicationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  return <MedicationReminderManager />;
}
