import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AutomationDemoWorkspace } from "@/components/AutomationDemoWorkspace";
import { DemoWorkspace } from "@/components/DemoWorkspace";
import { OrderDemoWorkspace } from "@/components/OrderDemoWorkspace";
import { WebsiteDemoView } from "@/components/WebsiteDemoView";
import { type DemoType, getClinicConfig, listPublicClinics } from "@/config/clinics";

function demoTypeTagline(demoType: DemoType): string {
  switch (demoType) {
    case "whatsapp-order":
      return "24/7 WhatsApp Ordering Live Demo";
    case "website":
      return "Interactive Website & Booking Preview";
    case "automation":
      return "Automated Client Intake & Ops Demo";
    default:
      return "24/7 WhatsApp Booking Live Demo";
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const demo = getClinicConfig(slug);
  if (!demo) {
    return {
      title: "Demo Not Found",
    };
  }

  const tagline = demoTypeTagline(demo.demoType);
  return {
    title: `${demo.name} | ${tagline}`,
    description: `Personalized interactive ${demo.sector} demo for ${demo.name} in ${demo.city}.`,
  };
}

export default async function ClinicDemoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const demo = getClinicConfig(slug);
  if (!demo) {
    notFound();
  }

  // Private lead demos (listedInSwitcher === false) never expose other leads or public presets in the header switcher
  const switcherClinics = demo.listedInSwitcher
    ? listPublicClinics().map((c) => ({
        slug: c.slug,
        name: c.name,
        shortName: c.shortName,
        city: c.city,
      }))
    : [];

  switch (demo.demoType) {
    case "whatsapp-order":
      return <OrderDemoWorkspace demo={demo} clinics={switcherClinics} />;
    case "website":
      return <WebsiteDemoView demo={demo} clinics={switcherClinics} />;
    case "automation":
      return <AutomationDemoWorkspace demo={demo} clinics={switcherClinics} />;
    default:
      return <DemoWorkspace initialClinic={demo} clinics={switcherClinics} />;
  }
}
