"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Fades and lifts content into view once.
 *
 * Nothing is hidden in the server HTML: crawlers and no-JS visitors see everything.
 * After hydration, only blocks still below the fold are marked pending (before paint),
 * then revealed by a shared IntersectionObserver. The state lives in an unmanaged
 * data attribute, so React re-renders and <Activity> show/hide never reset it.
 */
let observer: IntersectionObserver | null = null;

function getObserver(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.revealState = "in";
        observer?.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
  );
  return observer;
}

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger in milliseconds. */
  delay?: number;
  as?: "div" | "section" | "li" | "article" | "figure";
}

export function Reveal({ children, className, delay = 0, as: Tag = "div" }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.revealState === "in") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.revealState = "in";
      return;
    }
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
      el.dataset.revealState = "in";
      return;
    }
    el.dataset.revealState = "pending";
    const io = getObserver();
    io.observe(el);
    return () => io.unobserve(el);
  }, []);

  const style = delay ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties) : undefined;
  return (
    <Tag ref={ref as never} data-reveal="" className={className} style={style}>
      {children}
    </Tag>
  );
}
