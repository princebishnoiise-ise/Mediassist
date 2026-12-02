import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { HealthRecordsVault } from "@/components/health-records-vault";
import Link from "next/link";
import { LocalizedText } from "@/lib/site-language";

export default async function HealthRecordsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700"><LocalizedText text="Your documents" /></p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="mt-1 text-3xl font-bold text-slate-900"><LocalizedText text="My Health Records" /></h1>
            <p className="mt-2 max-w-2xl text-slate-600">
              <LocalizedText text="Privately store, search, preview, and manage reports, prescriptions, scans, and family health documents." />
            </p>
          </div>
          <Link href="/report-analyzer" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">
            <LocalizedText text="Analyze a report" />
          </Link>
        </div>
      </header>
      <HealthRecordsVault />
    </div>
  );
}
