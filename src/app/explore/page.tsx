import type { Metadata } from "next";
import { PhaseStub } from "@/components/stub/PhaseStub";

export const metadata: Metadata = {
  title: "360° Tour",
  description: "Orbit Sukoon Residences, isolate a floor and walk the show villa in 360°.",
  robots: { index: false, follow: true },
};

export default function ExplorePage() {
  return (
    <PhaseStub
      variant="app"
      eyebrow="Phase 3 · In build"
      title="The 360° tour"
      lead="The interactive exterior and the room-by-room tour of the show villa are being built next."
      upcoming={[
        "Exterior orbit with four lighting moods",
        "Floor isolation, unit cards and dimensioned plans",
        "Sky Villa cutaway",
        "Six rooms in 360° with hotspots and a guided walk",
      ]}
      links={[{ href: "/residences", label: "Residences" }]}
    />
  );
}
