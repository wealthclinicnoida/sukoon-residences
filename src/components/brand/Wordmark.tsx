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
 */
export function Reclaim({ lead, sub, as: Tag = "h2", className }: { lead: string; sub: string; as?: "h2" | "h3" | "p"; className?: string }) {
  const match = /^(.*)\((.*)\)(.*)$/.exec(lead);
  const [before, inner, after] = match ? [match[1], match[2], match[3]] : [lead, "", ""];
  const spoken = `${before}${inner}${after}`.toLowerCase();
  return (
    <Tag className={cx("leading-none", className)}>
      <span className="sr-only">
        {spoken.charAt(0).toUpperCase() + spoken.slice(1)} {sub}
      </span>
      <span aria-hidden="true" className="font-wordmark block pl-[0.3em] tracking-[0.3em]">
        {before}
        {match && (
          <>
            <span className="font-extralight">(</span>
            <span className="font-medium">{inner}</span>
            <span className="font-extralight">)</span>
          </>
        )}
        {after}
      </span>
      <span aria-hidden="true" className="font-wordmark mt-[1.1em] block pl-[0.55em] text-[0.3em] tracking-[0.55em] uppercase">
        {sub}
      </span>
    </Tag>
  );
}
