import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { FamilyProfileManager } from "@/components/family-profile-manager";
import { LocalizedText } from "@/lib/site-language";

export default async function FamilyPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700"><LocalizedText text="MediAssist family" /></p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900"><LocalizedText text="Family health profiles" /></h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          <LocalizedText text="Keep each member's care separate. Adults must explicitly approve caregiver permissions; guardian-managed profiles automatically require renewed adult consent when they turn 18." />
        </p>
      </header>
      <FamilyProfileManager />
    </div>
  );
}
