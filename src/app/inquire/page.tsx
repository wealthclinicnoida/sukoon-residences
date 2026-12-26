import { FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Eyebrow } from "@/components/home/Eyebrow";
import { InquireAddress } from "@/components/inquire/InquireAddress";
import { InquiryDesk } from "@/components/inquire/InquiryDesk";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { Reveal } from "@/components/shell/Reveal";
import { project } from "@/data/project";

export const metadata: Metadata = {
  title: "Private Viewing",
  description: "Arrange a private viewing of Sukoon Residences, Narendra Nagar: an on-site visit, a virtual 360° guided tour or the price sheet, with your Decor Studio design and residence attached.",
  // Noindex until launch, and always while the inquiry adapter runs in demo mode (ASSET_REPLACEMENT_GUIDE.md).
  robots: { index: false, follow: true },
};

/** The concierge desk, from project.concierge. Every detail is a placeholder until the client confirms it. */
function ConciergeDesk() {
  const { concierge } = project;
  const rows: [string, string, string?][] = [
    ["Telephone", concierge.phone, "Placeholder number"],
    ["Email", concierge.email, "Placeholder: the .example domain is reserved and never routes"],
    ["Hours", concierge.hours],
    ["Experience Centre", concierge.experienceCentre],
  ];
  return (
    <div className="space-y-6">
      <section aria-labelledby="desk-title" className="border border-ink/80 p-6">
        <p className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">Concierge desk</p>
        <h2 id="desk-title" className="mt-3 font-display text-[1.75rem] leading-tight font-light">
          {concierge.name}
        </h2>
        <dl className="mt-5 border-t border-hairline">
          {rows.map(([k, v, flag]) => (
            <div key={k} className="border-b border-hairline py-3">
              <dt className="spec text-[9.5px] uppercase tracking-[0.2em] text-taupe-text">{k}</dt>
              <dd className="spec mt-1 text-[13px] break-all">{v}</dd>
              {flag && (
                <dd className="mt-1 inline-flex items-center gap-1.5 border border-dashed border-bronze/70 px-1.5 py-0.5 text-[10.5px] text-bronze-deep">
                  {flag}
                </dd>
              )}
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[11.5px] leading-relaxed text-taupe-text">{concierge.note}</p>
      </section>

      <section aria-labelledby="demo-title" className="bg-navy-deep p-6 text-alabaster" data-tone="navy">
        <p className="flex items-center gap-2 text-bronze">
          <FlaskConical className="size-4" strokeWidth={1.25} aria-hidden="true" />
          <span id="demo-title" className="spec text-[10px] uppercase tracking-[0.2em]">
            Demo mode
          </span>
        </p>
        <p className="mt-4 text-[13px] leading-relaxed text-alabaster/80">
          Submissions are simulated. You will get a booking reference on screen, but nothing is emailed, messaged or stored, and no one is notified, until this form is connected to the concierge&rsquo;s email service (Resend), CRM or webhook.
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-stone-muted">Your details stay in this browser tab and are cleared once submitted.</p>
      </section>
    </div>
  );
}

/**
 * /inquire: the concierge form. Prerendered in full; only InquireAddress reads the
 * address (?intent, ?design or ?d, ?unit), inside its own <Suspense>, and attaches what
 * it names on the client. Submission is demo mode (src/lib/inquiry.ts).
 */
export default function InquirePage() {
  return (
    <>
      <Suspense fallback={null}>
        <InquireAddress />
      </Suspense>

      <section aria-labelledby="inquire-title" className="bg-alabaster text-ink">
        <div className="mx-auto max-w-[1600px] px-5 pt-36 pb-28 md:px-10 md:pt-44 md:pb-36">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Reveal>
                <Eyebrow index="01" className="text-taupe-text">
                  Private Viewing
                </Eyebrow>
              </Reveal>
              <SplitTextReveal as="h1" id="inquire-title" text={["Arrange a", "private viewing."]} delay={80} className="mt-10 font-display text-display font-light tracking-display" />
            </div>
            <Reveal delay={180} className="lg:col-span-4 lg:col-start-9 lg:self-end">
              <p className="text-[15px] leading-relaxed text-ink-muted">
                Visit {project.locality}, take a guided virtual tour, or ask for the price sheet. Attach a residence and a room you have composed in the Decor Studio, and the concierge will come prepared.
              </p>
            </Reveal>
          </div>

          <div className="mt-20 border-t border-ink/80 pt-12">
            <InquiryDesk aside={<ConciergeDesk />} />
          </div>
        </div>
      </section>
    </>
  );
}
