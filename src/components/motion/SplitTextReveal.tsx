"use client";

import { Fragment, useRef, type CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { useEntrance } from "./use-entrance";

interface SplitTextRevealProps {
  /** A string is split into lines at sentence ends; an array is used line by line. */
  text: string | readonly string[];
  as?: "h1" | "h2" | "h3" | "p" | "span" | "div";
  id?: string;
  className?: string;
  lineClassName?: string;
  /** "word": every word rises from its own mask (default). "line": each line as one. */
  by?: "word" | "line";
  /** Base delay, ms. */
  delay?: number;
  /** Delay between successive words or lines, ms. */
  stagger?: number;
}

/**
 * Display lines that rise out of overflow-hidden masks with the architectural ease
 * [0.22, 1, 0.36, 1], staggered, once in view. The real words stay in the DOM in
 * reading order (no aria-label copies, no duplicated text for crawlers); the server
 * HTML and reduced motion show them in place.
 */
export function SplitTextReveal({ text, as: Tag = "p", id, className, lineClassName, by = "word", delay = 0, stagger = 60 }: SplitTextRevealProps) {
  const ref = useRef<HTMLElement>(null);
  useEntrance(ref);
  const lines = typeof text === "string" ? text.split(/(?<=\.)\s+/) : text;
  const style = { "--split-delay": `${delay}ms`, "--split-stagger": `${stagger}ms` } as CSSProperties;
  let i = 0;

  return (
    <Tag ref={ref as never} id={id} className={cx("split", className)} style={style}>
      {lines.map((line, li) => (
        <span key={li} className={cx("split-line", lineClassName)} data-mask={by === "line" ? "" : undefined}>
          {by === "line" ? (
            <span className="split-word" style={{ "--i": i++ } as CSSProperties}>
              {line}
            </span>
          ) : (
            line.split(" ").map((word, wi, words) => (
              <Fragment key={wi}>
                <span className="split-mask">
                  <span className="split-word" style={{ "--i": i++ } as CSSProperties}>
                    {word}
                  </span>
                </span>
                {wi < words.length - 1 ? " " : null}
              </Fragment>
            ))
          )}
        </span>
      ))}
    </Tag>
  );
}
