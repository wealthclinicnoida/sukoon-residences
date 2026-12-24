import Image from "next/image";
import Link from "next/link";
import { PauseDivider } from "@/components/brand/PauseBrackets";
import { project } from "@/data/project";
import { assetSlots, logo } from "@/lib/assets";
import { cx } from "@/lib/cx";
import { primaryNav } from "@/lib/routes";

const slotList = Object.values(assetSlots);
const finalImagery = slotList.filter((slot) => slot.src).length;

const heading = "font-mono text-[10px] uppercase tracking-[0.24em] text-stone-muted";
const linkClass = "transition-colors duration-500 ease-architectural hover:text-bronze";

/**
 * Navy footer: the gold crest (gold appears only on navy grounds), navigation,
 * placeholder concierge details, registration status and the demo-data disclaimer.
 * Contact details render as text, not links, until the client confirms them.
 */
export function SiteFooter() {
  const { concierge } = project;
  return (
    <footer data-tone="navy" className="relative border-t border-hairline-dark">
      <div className="mx-auto max-w-[1600px] px-5 pb-10 pt-20 md:px-10 md:pt-28">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
          <div className="flex flex-col items-start gap-8">
            <Image src={logo.gold.src} width={logo.gold.width} height={logo.gold.height} alt={logo.gold.alt} sizes="176px" className="h-auto w-36 md:w-44" />
            <p className="max-w-xs font-display text-2xl font-light leading-snug text-alabaster/90">{project.lines.manifesto}</p>
            <p className={heading}>
              {project.positioning} · {project.city}, {project.region}
            </p>
          </div>

          <div className="grid gap-12 sm:grid-cols-3">
            <nav aria-label="Footer">
              <h2 className={heading}>Explore</h2>
              <ul className="mt-6 space-y-3 text-sm">
                {primaryNav.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/inquire" className={linkClass}>
                    Private Viewing
                  </Link>
                </li>
              </ul>
            </nav>

            <div>
              <h2 className={heading}>Concierge</h2>
              <dl className="mt-6 space-y-4 text-sm">
                <div>
                  <dt className="sr-only">Desk</dt>
                  <dd>{concierge.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-muted">Email</dt>
                  <dd className="spec mt-1 break-all">{concierge.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-muted">Telephone</dt>
                  <dd className="spec mt-1">{concierge.phone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-muted">Hours</dt>
                  <dd className="spec mt-1">{concierge.hours}</dd>
                </div>
              </dl>
              <p className="mt-5 border-l border-bronze/60 pl-3 text-xs leading-relaxed text-stone-muted">Placeholder details, pending client confirmation.</p>
            </div>

            <div>
              <h2 className={heading}>Experience Centre</h2>
              <p className="mt-6 text-sm leading-relaxed">{concierge.experienceCentre}</p>
              <p className="spec mt-8 inline-flex border border-hairline-dark px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-alabaster/90">{project.rera.label}</p>
            </div>
          </div>
        </div>

        <PauseDivider className="mt-20 md:mt-24" />

        <div className="mt-10 grid gap-6 text-xs leading-relaxed text-stone-muted lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-16">
          <p className="max-w-3xl">{project.disclaimer}</p>
          <div className="flex flex-col gap-2 lg:items-end lg:text-right">
            <p className="spec">
              Imagery {finalImagery}/{slotList.length} final ·{" "}
              <span className={cx(finalImagery < slotList.length && "text-bronze")}>{finalImagery < slotList.length ? "procedural plates in use" : "all slots supplied"}</span>
            </p>
            <p>© {project.plainName}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
