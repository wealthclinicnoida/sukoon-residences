"use client";

import { motion, useScroll } from "framer-motion";
import { useEffect, useState } from "react";
import { cx } from "@/lib/cx";

export interface Chapter {
  /** Element id of the band. */
  id: string;
  index: string;
  label: string;
  /** Ground colour of the band, so the rail stays legible over it. */
  tone: "dark" | "light";
}

/**
 * Fixed right-edge chapter rail (xl and up only, so it never crowds smaller layouts).
 * The active chapter is whichever band crosses the middle of the viewport; a bronze
 * hairline fills with page progress. Markers are plain in-page anchors, which Lenis turns
 * into smooth scrolls (native jumps under reduced motion). The active label announces
 * itself for a moment when the chapter changes, then fades so it never parks over page
 * content; hover and keyboard focus bring any label back.
 */
export function ScrollChapterRail({ chapters }: { chapters: readonly Chapter[] }) {
  const [active, setActive] = useState(chapters[0]?.id ?? "");
  const [announce, setAnnounce] = useState(false);
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    let quiet: number | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setActive(entry.target.id);
          setAnnounce(true);
          window.clearTimeout(quiet);
          quiet = window.setTimeout(() => setAnnounce(false), 1800);
        }
      },
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
    );
    for (const c of chapters) {
      const el = document.getElementById(c.id);
      if (el) io.observe(el);
    }
    return () => {
      io.disconnect();
      window.clearTimeout(quiet);
    };
  }, [chapters]);

  const tone = chapters.find((c) => c.id === active)?.tone ?? "dark";
  const dark = tone === "dark";

  return (
    <nav aria-label="Page chapters" className={cx("intro-shell pointer-events-none fixed top-1/2 right-5 z-40 hidden -translate-y-1/2 xl:block", dark ? "text-alabaster" : "text-ink")}>
      <ol className="relative flex flex-col items-end gap-1">
        <span aria-hidden="true" className="absolute top-3 right-[5px] bottom-3 w-px bg-current opacity-20" />
        <motion.span aria-hidden="true" className="absolute top-3 right-[5px] bottom-3 w-px origin-top bg-bronze" style={{ scaleY: scrollYProgress }} />
        {chapters.map((c) => {
          const on = c.id === active;
          return (
            <li key={c.id} className="relative">
              {/* Only the marker takes hits; the label floats out of flow so it never covers page content. */}
              <a href={`#${c.id}`} aria-current={on ? "true" : undefined} data-say={(on && announce) || undefined} className="group pointer-events-auto relative flex items-center py-2 pl-2 focus-visible:outline-offset-2">
                <span
                  className={cx(
                    "spec pointer-events-none absolute top-1/2 right-full mr-2 -translate-y-1/2 translate-x-1.5 px-2 py-1 text-[9px] uppercase tracking-[0.22em] whitespace-nowrap opacity-0 transition-[opacity,translate] duration-500 ease-architectural group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 group-data-say:translate-x-0 group-data-say:opacity-100",
                    dark ? "bg-navy-deep/70" : "bg-alabaster/85",
                  )}
                >
                  {c.index} {c.label}
                </span>
                <span aria-hidden="true" className={cx("block size-[11px] border transition-transform duration-500 ease-architectural", on ? "scale-100 border-bronze bg-bronze" : "scale-[0.55] border-current bg-transparent opacity-70")} />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
