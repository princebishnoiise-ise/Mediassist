import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { MedicalReportAnalyzer } from "@/components/medical-report-analyzer";

export default async function ReportAnalyzerPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  return <MedicalReportAnalyzer />;
}
