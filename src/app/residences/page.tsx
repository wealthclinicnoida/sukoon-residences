import type { Metadata } from "next";
import { PhaseStub } from "@/components/stub/PhaseStub";

export const metadata: Metadata = {
  title: "Residences",
  description: "Forest Suites, Riverfront Sanctuaries and Ridge Residences on F1–F4, and the Sky Villa Penthouses on F5, at Sukoon, Narendra Nagar, Rishikesh.",
  robots: { index: false, follow: true },
};

export default function ResidencesPage() {
  return (
    <PhaseStub
      eyebrow="Residences · In build"
      title="The residences"
      lead="Plans, areas and live availability for every home in the building."
      upcoming={["Typology filter: 2 BHK, 3 BHK, 4 BHK and Sky Villa", "Level-by-level availability ledger", "Dimensioned plans with sq.ft. and sq.m.", "Links into the 360° tour and the Decor Studio"]}
      links={[{ href: "/inquire", label: "Request a private viewing" }]}
    />
  );
}
