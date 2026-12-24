import type { Metadata } from "next";
import { PhaseStub } from "@/components/stub/PhaseStub";
import { project } from "@/data/project";

export const metadata: Metadata = {
  title: "Private Viewing",
  description: "Request a private viewing of Sukoon Residences: an on-site visit, a virtual walkthrough or the price sheet.",
  robots: { index: false, follow: true },
};

export default function InquirePage() {
  const { concierge } = project;
  return (
    <PhaseStub
      eyebrow="Private Viewing · In build"
      title="Request a private viewing"
      lead="The concierge form is in build. Until it is connected, nothing on this page is sent anywhere."
      upcoming={["On-site visit, virtual walkthrough or price sheet", "Attach a saved Decor Studio design or a residence", "Preferred date, time and contact method"]}
      links={[{ href: "/residences", label: "Residences" }]}
    >
      <h2 className="spec text-[11px] uppercase tracking-[0.24em] text-taupe-text">Concierge</h2>
      <dl className="mt-6 space-y-4 border-t border-hairline pt-6 text-sm">
        <div>
          <dt className="text-xs text-taupe-text">Desk</dt>
          <dd className="mt-1">{concierge.name}</dd>
        </div>
        <div>
          <dt className="text-xs text-taupe-text">Email</dt>
          <dd className="spec mt-1 break-all">{concierge.email}</dd>
        </div>
        <div>
          <dt className="text-xs text-taupe-text">Telephone</dt>
          <dd className="spec mt-1">{concierge.phone}</dd>
        </div>
        <div>
          <dt className="text-xs text-taupe-text">Hours</dt>
          <dd className="spec mt-1">{concierge.hours}</dd>
        </div>
        <div>
          <dt className="text-xs text-taupe-text">Experience Centre</dt>
          <dd className="mt-1">{concierge.experienceCentre}</dd>
        </div>
      </dl>
      <p className="mt-6 border-l border-bronze pl-3 text-xs leading-relaxed text-taupe-text">Placeholder details, pending client confirmation.</p>
    </PhaseStub>
  );
}
