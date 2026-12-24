import type { Metadata } from "next";
import { PhaseStub } from "@/components/stub/PhaseStub";

export const metadata: Metadata = {
  title: "Wellness",
  description: "Hydrotherapy, yoga, breathwork, Ayurveda and forest dining at Sukoon Residences.",
  robots: { index: false, follow: true },
};

export default function WellnessPage() {
  return (
    <PhaseStub
      eyebrow="Wellness · In build"
      title="Wellness"
      lead="The six pillars, the daily rhythm and the material principles behind the building."
      upcoming={["The six wellness pillars in detail", "A day at Sukoon, hour by hour", "Materials, water and quiet"]}
      links={[{ href: "/location", label: "Location" }]}
    />
  );
}
