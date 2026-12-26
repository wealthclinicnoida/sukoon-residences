import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";

/**
 * Typeset SUKOON / RES(I)DENCES lockup in the deck's wide geometric sans.
 * Screen readers hear "Sukoon Residences". Font size sets the scale.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex flex-col items-center leading-none", className)}>
      <span className="sr-only">Sukoon Residences</span>
      <span aria-hidden="true" className="font-wordmark pl-[0.42em] tracking-[0.42em]">
        SUKOON
      </span>
      <span aria-hidden="true" className="font-wordmark mt-[0.5em] pl-[0.5em] text-[0.44em] tracking-[0.5em]">
        RES(I)DENCES
      </span>
    </span>
  );
}

/**
 * RECLA(I)M lockup as set on deck slides 5–8: the I at full weight, brackets lighter.
 * `lead` comes from project.lines (e.g. "RECLA(I)M").
 *
 * With `reveal`, each line sits in its own mask (.split-line / .split-word) so a parent
 * carrying the `split` class and data-motion (see InView) can raise them in turn; the
 * server HTML shows the finished lockup.
 */
export function Reclaim({ lead, sub, as: Tag = "h2", className, reveal = false }: { lead: string; sub: string; as?: "h2" | "h3" | "p"; className?: string; reveal?: boolean }) {
  const match = /^(.*)\((.*)\)(.*)$/.exec(lead);
  const [before, inner, after] = match ? [match[1], match[2], match[3]] : [lead, "", ""];
  const spoken = `${before}${inner}${after}`.toLowerCase();
  const leadLine = (
    <>
      {before}
      {match && (
        <>
          <span className="font-extralight">(</span>
          <span className="font-medium">{inner}</span>
          <span className="font-extralight">)</span>
        </>
      )}
      {after}
    </>
  );
  return (
    <Tag className={cx("leading-none", className)}>
      <span className="sr-only">
        {spoken.charAt(0).toUpperCase() + spoken.slice(1)} {sub}
      </span>
      {reveal ? (
        <>
          <span aria-hidden="true" className="split-line" data-mask="">
            <span className="split-word font-wordmark pl-[0.3em] tracking-[0.3em]" style={{ "--i": 0 } as CSSProperties}>
              {leadLine}
            </span>
          </span>
          <span aria-hidden="true" className="split-line mt-[1.1em] text-[0.3em]" data-mask="">
            <span className="split-word font-wordmark pl-[0.55em] tracking-[0.55em] uppercase" style={{ "--i": 1 } as CSSProperties}>
              {sub}
            </span>
          </span>
        </>
      ) : (
        <>
          <span aria-hidden="true" className="font-wordmark block pl-[0.3em] tracking-[0.3em]">
            {leadLine}
          </span>
          <span aria-hidden="true" className="font-wordmark mt-[1.1em] block pl-[0.55em] text-[0.3em] tracking-[0.55em] uppercase">
            {sub}
          </span>
        </>
      )}
    </Tag>
  );
}
