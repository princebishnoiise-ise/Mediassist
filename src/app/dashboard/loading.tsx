import { LocalizedText } from "@/lib/site-language";

export default function DashboardLoading() {
  return (
    <div role="status" aria-busy="true" className="animate-pulse space-y-7">
      <p className="sr-only"><LocalizedText text="Loading your health dashboard…" /></p>
      <div className="space-y-3">
        <div className="h-4 w-48 rounded bg-slate-200" />
        <div className="h-9 w-72 max-w-full rounded bg-slate-200" />
        <div className="h-4 w-full max-w-xl rounded bg-slate-200" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 rounded-2xl bg-white shadow-card" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-72 rounded-2xl bg-white shadow-card" />
        <div className="h-72 rounded-2xl bg-white shadow-card" />
      </div>
    </div>
  );
}
