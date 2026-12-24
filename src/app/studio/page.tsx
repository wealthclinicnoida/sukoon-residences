import type { Metadata } from "next";
import { PhaseStub } from "@/components/stub/PhaseStub";

export const metadata: Metadata = {
  title: "Decor Studio",
  description: "Finish the show residence your way: floors, walls, ceilings, furniture and light, with an indicative upgrade estimate.",
  robots: { index: false, follow: true },
};

export default function StudioPage() {
  return (
    <PhaseStub
      variant="app"
      eyebrow="In build"
      title="The Decor Studio"
      lead="The live decor configurator for the show residence follows the 360° tour."
      upcoming={[
        "Four signature themes and six material layers",
        "Time of day and colour temperature",
        "Undo, redo, saved designs and share links",
        "Indicative upgrade estimate and PDF summary",
      ]}
      links={[{ href: "/residences", label: "Residences" }]}
    />
  );
}
