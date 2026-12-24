import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { ScrollLock } from "@/components/shell/ScrollLock";
import { cta, textLink } from "@/components/ui/cta";

interface PhaseStubProps {
  eyebrow: string;
  title: string;
  lead: string;
  upcoming: string[];
  /** "app": full-viewport navy frame for the 3D routes (scroll locked, no footer). */
  variant?: "editorial" | "app";
  links?: { href: Route; label: string }[];
  children?: ReactNode;
}

/**
 * Placeholder for routes still in build. Every stub is noindex (see each page's metadata)
 * and says plainly what is coming, so nothing implies a feature that does not exist yet.
 */
export function PhaseStub({ eyebrow, title, lead, upcoming, variant = "editorial", links = [], children }: PhaseStubProps) {
  if (variant === "app") {
    return (
      <section data-tone="navy" aria-labelledby="stub-title" className="relative flex h-svh flex-col items-center justify-center overflow-hidden px-5 text-center">
        <ScrollLock reason={`stub:${title}`} />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "linear-gradient(#A88B5D 1px, transparent 1px), linear-gradient(90deg, #A88B5D 1px, transparent 1px)", backgroundSize: "64px 64px" }}
        />
        <div className="relative flex max-w-xl flex-col items-center">
          <PauseBrackets className="text-3xl text-bronze" gap="2.5rem" />
          <p className="spec mt-10 text-[11px] uppercase tracking-[0.28em] text-stone-muted">{eyebrow}</p>
          <h1 id="stub-title" className="mt-6 font-display text-headline font-light tracking-display">
            {title}
          </h1>
          <p className="mt-6 text-[15px] leading-relaxed text-alabaster/80">{lead}</p>
          <ul className="mt-10 w-full border-t border-hairline-dark text-left">
            {upcoming.map((item) => (
              <li key={item} className="spec border-b border-hairline-dark py-3 text-xs text-alabaster/85">
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/" className={cta.ghostLight}>
              <ArrowLeft className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Back to home
            </Link>
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={cta.ghostLight}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="stub-title" className="bg-alabaster text-ink">
      <div className="mx-auto min-h-[80svh] max-w-[1600px] px-5 pb-28 pt-40 md:px-10 md:pt-48">
        <p className="spec text-[11px] uppercase tracking-[0.28em] text-taupe-text">{eyebrow}</p>
        <h1 id="stub-title" className="mt-8 max-w-3xl font-display text-display font-light tracking-display">
          {title}
        </h1>
        <p className="mt-10 max-w-xl text-[15px] leading-relaxed text-ink-muted">{lead}</p>
        <div className="mt-16 grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="spec text-[11px] uppercase tracking-[0.24em] text-taupe-text">In build</h2>
            <ul className="mt-6 border-t border-hairline">
              {upcoming.map((item) => (
                <li key={item} className="border-b border-hairline py-4 text-sm">
                  {item}
                </li>
              ))}
            </ul>
          </div>
          {children && <div className="lg:col-span-5 lg:col-start-8">{children}</div>}
        </div>
        <div className="mt-16 flex flex-wrap items-center gap-8">
          <Link href="/" className={textLink}>
            <ArrowLeft className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Back to home
          </Link>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={textLink}>
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
