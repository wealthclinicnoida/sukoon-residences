"use client";

import { Bookmark, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/brand/Wordmark";
import { cta } from "@/components/ui/cta";
import { cx } from "@/lib/cx";
import { useHeaderOverDark, useIsApplePlatform, useModalDialog, useScrolledPast } from "@/lib/hooks";
import { appRoutes, overlayHeaderRoutes, primaryNav } from "@/lib/routes";
import { useSanctuaryStore, useSavedCount } from "@/store/useSanctuaryStore";
import { AmbientToggle } from "./AmbientToggle";

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * Floating header. Transparent over full-bleed heroes, frosted alabaster with a 1px
 * hairline once the page scrolls, frosted navy over dark bands (data-tone="navy") and
 * the 3D app routes. Every value it reads
 * from the browser (scroll, platform, saved count) has a server snapshot, so the first
 * client render always matches the HTML.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const scrolled = useScrolledPast(32);
  const overDark = useHeaderOverDark();
  const apple = useIsApplePlatform();
  const savedCount = useSavedCount();
  const setPaletteOpen = useSanctuaryStore((s) => s.setCommandPaletteOpen);
  const setSavedOpen = useSanctuaryStore((s) => s.setSavedDrawerOpen);
  const [menuOpen, setMenuOpen] = useState(false);

  const tone = appRoutes.has(pathname) || (scrolled && overDark) ? "navy" : overlayHeaderRoutes.has(pathname) && !scrolled ? "overlay" : "light";
  const ctaClass = tone === "light" ? cta.ghostDark : cta.ghostLight;

  return (
    <header data-header={tone} className="site-header intro-shell fixed inset-x-0 top-0 z-50">
      <div className="mx-auto grid h-[72px] max-w-[1600px] grid-cols-[1fr_auto] items-center gap-6 px-5 md:px-10 lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="justify-self-start text-[15px] md:text-base" aria-label="Sukoon Residences, home">
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {primaryNav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "relative py-2 text-[11px] font-medium uppercase tracking-[0.22em] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-bronze after:transition-transform after:duration-500 after:ease-architectural hover:after:scale-x-100",
                      active ? "after:scale-x-100" : "after:scale-x-0",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center justify-self-end gap-1 md:gap-2">
          <button type="button" onClick={() => setPaletteOpen(true)} className="hidden h-10 items-center gap-2.5 px-2.5 transition-opacity hover:opacity-70 sm:inline-flex" aria-keyshortcuts={apple ? "Meta+K" : "Control+K"}>
            <Search className="size-4" strokeWidth={1.25} aria-hidden="true" />
            <span className="sr-only">Search</span>
            <kbd className="spec border border-current/25 px-1.5 py-0.5 text-[10px] opacity-75">{apple ? "⌘K" : "Ctrl K"}</kbd>
          </button>
          <AmbientToggle className="hidden sm:inline-flex" />
          <button type="button" onClick={() => setSavedOpen(true)} className="relative inline-flex h-10 items-center gap-2 px-2.5 transition-opacity hover:opacity-70">
            <Bookmark className="size-4" strokeWidth={1.25} aria-hidden="true" />
            <span className="sr-only">Saved designs{savedCount ? `, ${savedCount}` : ""}</span>
            {savedCount > 0 && (
              <span aria-hidden="true" className="spec min-w-5 bg-bronze px-1 text-center text-[10px] leading-5 text-navy-deep">
                {savedCount}
              </span>
            )}
          </button>
          <Link href="/inquire" className={cx(ctaClass, "ml-2 hidden h-10 md:inline-flex")} data-cursor="enter">
            Private Viewing
          </Link>
          <button type="button" onClick={() => setMenuOpen(true)} className="inline-flex h-10 items-center gap-2 px-2.5 lg:hidden" aria-haspopup="dialog" aria-expanded={menuOpen}>
            <Menu className="size-5" strokeWidth={1.25} aria-hidden="true" />
            <span className="sr-only">Menu</span>
          </button>
        </div>
      </div>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} pathname={pathname} />
    </header>
  );
}

function MobileMenu({ open, onClose, pathname }: { open: boolean; onClose: () => void; pathname: string }) {
  const ref = useModalDialog(open, onClose);
  const setPaletteOpen = useSanctuaryStore((s) => s.setCommandPaletteOpen);
  return (
    <dialog ref={ref} className="menu-sheet" aria-label="Menu">
      <div className="flex h-full flex-col px-6 pb-10 pt-5">
        <div className="flex items-center justify-between">
          <Wordmark className="text-[15px]" />
          <button type="button" onClick={onClose} className="inline-flex size-11 items-center justify-center" aria-label="Close menu">
            <X className="size-5" strokeWidth={1.25} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Primary" className="mt-14 flex-1">
          <ul className="divide-y divide-hairline-dark border-y border-hairline-dark">
            {[{ href: "/", label: "Home" } as const, ...primaryNav].map((item, i) => (
              <li key={item.href}>
                <Link href={item.href} onNavigate={onClose} aria-current={isActive(pathname, item.href) ? "page" : undefined} className="flex items-baseline justify-between py-4 font-display text-4xl font-light">
                  {item.label}
                  <span aria-hidden="true" className="spec text-xs text-stone-muted">
                    {String(i).padStart(2, "0")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              setPaletteOpen(true);
            }}
            className="inline-flex h-11 items-center gap-2 border border-hairline-dark px-4 text-[11px] uppercase tracking-[0.22em]"
          >
            <Search className="size-4" strokeWidth={1.25} aria-hidden="true" /> Search
          </button>
          <AmbientToggle showLabel className="h-11 border border-hairline-dark px-4" />
        </div>
        <Link href="/inquire" onNavigate={onClose} className={cx(cta.light, "mt-6 w-full")}>
          Request a Private Viewing
        </Link>
      </div>
    </dialog>
  );
}
