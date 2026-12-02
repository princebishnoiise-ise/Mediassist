import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CarePlanBoard } from "@/components/care-plan-board";
import { LocalizedText } from "@/lib/site-language";

export default async function CarePlanPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700"><LocalizedText text="After your visit" /></p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900"><LocalizedText text="Care Plan Companion" /></h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          <LocalizedText text="Keep track of follow-up tasks and reminders you enter, including instructions from your clinician." />
        </p>
      </header>
      <CarePlanBoard />
    </div>
  );
}
