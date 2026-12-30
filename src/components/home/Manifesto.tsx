import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DrawLine } from "@/components/motion/DrawLine";
import { RollingStat } from "@/components/motion/RollingStat";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { textLink } from "@/components/ui/cta";
import { project } from "@/data/project";
import { inventorySummary } from "@/data/residences";
import { getAsset } from "@/lib/assets";
import { Eyebrow } from "./Eyebrow";
import { ManifestoDiptych } from "./ManifestoDiptych";

const figure = (id: string) => {
  const f = project.siteFigures.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown site figure: ${id}`);
  return f;
};

/** The 2B + 5F ledger: basements, floors, homes (counted from the inventory) and open landscape. */
const ledger = [
  { id: "basements", label: "Basements", value: figure("basements").value, unit: figure("basements").unit },
  { id: "floors", label: "Floors", value: figure("floors").value, unit: figure("floors").unit },
  { id: "homes", label: "Homes", value: String(inventorySummary.homes), unit: `${inventorySummary.residences} residences · ${inventorySummary.penthouses} Sky Villas` },
  { id: "open", label: "Open landscape", value: `${figure("open").value}%`, unit: figure("open").unit.replace(/^%\s*/, "") },
];

/** B2 → B1 → F1–F4 → F5, bottom to top: each chip glides down to the 360° section. */
const stack = [
  { id: "B2", detail: "Parking · EV · plant" },
  { id: "B1", detail: "Wellness & Spa Club" },
  { id: "F1–F4", detail: "Residences" },
  { id: "F5", detail: "Sky Villa penthouses" },
];

/**
 * Band 02: the manifesto on alabaster, as a sticky editorial split. On desktops the
 * left column (the deck line, the narrative and the link) stays pinned while the photo
 * diptych on the right travels past it: a tall primary frame and an overlapping
 * secondary one, opening with curtain wipes and separating in depth. Below, a full-width
 * 2B + 5F ledger draws its hairlines while the huge figures count up, and a stack strip
 * glides down to the 360° section.
 */
export function Manifesto() {
  return (
    <section id="manifesto" aria-labelledby="manifesto-title" className="bg-alabaster text-ink">
      <div className="mx-auto max-w-[1600px] px-5 pt-28 pb-24 md:px-10 md:pt-40 md:pb-32">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:sticky lg:top-32 lg:col-span-5 lg:self-start lg:pt-6">
            <Reveal>
              <Eyebrow index="02" className="text-taupe-text">
                Manifesto
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="manifesto-title" text={project.lines.manifesto} delay={120} stagger={70} className="mt-10 font-display text-[clamp(2.5rem,4.4vw,5rem)] leading-[0.98] font-light tracking-display" />
            <Reveal delay={160} className="mt-10 max-w-md space-y-5 text-[15px] leading-relaxed text-ink-muted">
              <p>
                {project.plainName} is a small community of homes stepped into the {project.locality} ridge above {project.city}, looking out across the valley and the river to the Himalayan ridge.
              </p>
              <p>
                Rooms are drawn around light, air and stillness. Lime, stone and timber are left to age; every home opens onto a deep valley deck, and the daylit lower level is given to the Wellness &amp; Spa Club, its hydrotherapy terrace cantilevered out toward the view.
              </p>
            </Reveal>
            <Reveal delay={240} className="mt-10">
              <Link href="/residences" className={textLink}>
                Explore the residences <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Reveal>
          </div>

          <div className="lg:col-span-7">
            <ManifestoDiptych
              primary={<ArchitecturalPlate slot="manifesto" fill decorative sizes="(min-width: 1024px) 44vw, 90vw" />}
              secondary={<ArchitecturalPlate slot="tour-ridge-deck" fill decorative sizes="(min-width: 1024px) 30vw, 60vw" />}
              primaryCaption={
                <>
                  <span>Representative image</span>
                  <span className="text-right">{getAsset("manifesto").alt}</span>
                </>
              }
              secondaryCaption="Representative · a deck above the valley"
            />
          </div>
        </div>

        <div className="mt-24 md:mt-36">
          <Reveal className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="spec flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-taupe-text">
              <span>Ledger</span>
              <span aria-hidden="true" className="h-px w-8 bg-current opacity-40" />
              <span>
                {project.configuration.value} · {project.configuration.detail} · Indicative
              </span>
            </p>
          </Reveal>

          <div className="relative">
            <DrawLine className="text-ink/70" />
            {/* Cell rules, drawn in sequence: row rules on phones, column rules from md. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-px bottom-0 grid grid-cols-2 grid-rows-2 text-hairline md:grid-cols-4 md:grid-rows-1">
              {ledger.map((f, i) => (
                <div key={f.id} className="relative">
                  <DrawLine className="absolute inset-x-0 bottom-0 md:hidden" delay={200 + i * 120} />
                  {i > 0 && <DrawLine axis="y" className="absolute top-0 left-0 max-md:hidden" delay={200 + i * 140} />}
                </div>
              ))}
            </div>
            <dl className="grid grid-cols-2 pt-px md:grid-cols-4">
              {ledger.map((f) => (
                <div key={f.id} className="flex flex-col-reverse py-8 pr-6 md:py-10 md:pl-8 md:first:pl-0">
                  <dt className="spec mt-4 text-[11px] uppercase tracking-[0.2em] text-taupe-text">
                    {f.label} <span className="text-ink-muted normal-case tracking-normal">· {f.unit}</span>
                  </dt>
                  <dd className="font-display text-[clamp(4rem,8.6vw,9rem)] leading-[0.8] font-light tracking-[-0.03em] [font-variant-numeric:lining-nums]">
                    <RollingStat value={f.value} />
                  </dd>
                </div>
              ))}
            </dl>
            <DrawLine className="text-hairline" delay={500} />
          </div>

          <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <nav aria-label="The 2B + 5F stack" className="flex flex-wrap items-center gap-2">
              {stack.map((s, i) => (
                <span key={s.id} className="flex items-center gap-2">
                  {i > 0 && (
                    <span aria-hidden="true" className="spec text-[11px] text-taupe-text">
                      →
                    </span>
                  )}
                  <a
                    href="#portal"
                    className="group spec inline-flex items-center gap-3 border border-hairline px-3.5 py-2.5 text-[10px] uppercase tracking-[0.18em] text-ink transition-colors duration-500 hover:border-bronze-deep hover:bg-travertine/60"
                  >
                    <span className="text-bronze-deep">{s.id}</span>
                    <span className="text-ink-muted transition-colors group-hover:text-ink">{s.detail}</span>
                  </a>
                </span>
              ))}
            </nav>
            <a href="#portal" className={textLink}>
              Inspect the 2B + 5F section <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </a>
          </div>
          <p className="mt-6 text-xs text-taupe-text">{project.siteFiguresNote.note}</p>
        </div>
      </div>
    </section>
  );
}
