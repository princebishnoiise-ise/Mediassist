import { DoctorDirectory } from "@/components/doctor-directory";
import { LocalizedText } from "@/lib/site-language";

export default function ConsultPage() {
  return (
    <div>
      <h1 className="text-3xl font-semibold text-slate-800"><LocalizedText text="Video consultation" /></h1>
      <p className="mt-1 mb-6 text-slate-600">
        <LocalizedText text="Doctors available for online visits. After payment, a meeting link is saved on My Bookings." />
      </p>
      <DoctorDirectory videoOnlyDefault />
    </div>
  );
}
