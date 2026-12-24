import type { Metadata } from "next";
import { PhaseStub } from "@/components/stub/PhaseStub";

export const metadata: Metadata = {
  title: "Location",
  description: "Sukoon Residences on the Ganga corridor near Rishikesh: setting and drive times.",
  robots: { index: false, follow: true },
};

export default function LocationPage() {
  return (
    <PhaseStub
      eyebrow="Location · In build"
      title="The setting"
      lead="The site, the river corridor and how long it takes to get everywhere that matters."
      upcoming={["Interactive corridor map", "Drive times to the ghats, the airport and the city", "Seasons and climate on the foothill"]}
      links={[{ href: "/wellness", label: "Wellness" }]}
    />
  );
}
