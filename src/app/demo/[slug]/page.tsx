import { notFound } from "next/navigation";
import { DemoWorkspace } from "@/components/DemoWorkspace";
import { getClinicConfig, listClinics } from "@/config/clinics";

export default async function ClinicDemoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const clinic = getClinicConfig(slug);
  if (!clinic) {
    notFound();
  }

  const allClinics = listClinics().map((c) => ({
    slug: c.slug,
    name: c.name,
    shortName: c.shortName,
    city: c.city,
  }));

  return <DemoWorkspace initialClinic={clinic} clinics={allClinics} />;
}
