import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DiagnosticsDirectory } from "@/components/diagnostics-directory";
import { LocalizedText } from "@/lib/site-language";

export default async function DiagnosticsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700"><LocalizedText text="Tests and checkups" /></p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900"><LocalizedText text="Diagnostics" /></h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          <LocalizedText text="Browse sample health-check packages and save a preferred collection request." />
        </p>
      </header>
      <DiagnosticsDirectory />
    </div>
  );
}
