import { DoctorDirectory } from "@/components/doctor-directory";
import { LocalizedText } from "@/lib/site-language";

export default function DoctorsPage() {
  return (
    <div>
      <h1 className="text-3xl font-semibold text-slate-800"><LocalizedText text="Find doctors" /></h1>
      <p className="mt-1 mb-6 text-slate-600">
        <LocalizedText text="We prioritise your city and locality from your health profile. Switch filters anytime. Choose in-clinic or video slots, then pay in INR." />
      </p>
      <DoctorDirectory />
    </div>
  );
}
