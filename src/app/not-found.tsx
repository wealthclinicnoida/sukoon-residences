import type { Metadata, Route } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { Eyebrow } from "@/components/home/Eyebrow";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This address is not part of the Sukoon Residences site.",
};

const ways: { href: Route; label: string; hint: string }[] = [
  { href: "/", label: "Home", hint: "The residence, the valley, the pause" },
  { href: "/residences", label: "Residences", hint: "Plans, areas and indicative availability" },
  { href: "/explore", label: "360° Tour", hint: "Orbit the building, walk the Sky Villa" },
];

/**
 * Root 404 for unmatched URLs and notFound(). A Server Component with no client code,
 * because Next.js ships this file with every route. Next adds `noindex` to 404 responses.
 */
export default function NotFound() {
  return (
    <section aria-labelledby="not-found-title" className="bg-alabaster text-ink">
      <div className="mx-auto grid min-h-svh max-w-[1600px] content-center gap-16 px-5 pt-36 pb-24 md:px-10 md:pt-44 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <Eyebrow index="404" className="text-taupe-text">
            Not on the plans
          </Eyebrow>
          <PauseBrackets className="mt-12 text-[3.25rem] text-bronze" gap="1.1em" />
          <h1 id="not-found-title" className="mt-10 font-display text-[clamp(2.6rem,6vw,5rem)] leading-[1.02] font-light tracking-display">
            This page isn&apos;t
            <br />
            on the drawings.
          </h1>
          <p className="mt-8 max-w-md text-[15px] leading-relaxed text-ink-muted">The address may have changed while the site is in preview, or the link may be mistyped. Pick up again from one of these.</p>
        </div>

        <nav aria-label="Ways back" className="lg:col-span-5 lg:col-start-8 lg:self-end">
          <ul className="border-t border-ink/80">
            {ways.map((w, i) => (
              <li key={w.href} className="border-b border-hairline">
                <Link href={w.href} className="group flex items-center gap-6 py-6 transition-colors duration-500 ease-architectural hover:bg-travertine/60 focus-visible:bg-travertine/60">
                  <span aria-hidden="true" className="spec w-8 shrink-0 pl-2 text-[10.5px] text-taupe-text">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[1.9rem] leading-none font-light">{w.label}</span>
                    <span className="spec mt-2 block text-[10.5px] text-taupe-text">{w.hint}</span>
                  </span>
                  <ArrowUpRight aria-hidden="true" className="mr-2 size-4 shrink-0 text-bronze-deep transition-transform duration-500 ease-architectural group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.25} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
