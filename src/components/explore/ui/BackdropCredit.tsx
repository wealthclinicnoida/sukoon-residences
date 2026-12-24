/**
 * Attribution for the valley panorama (CC BY-SA 4.0) wrapped behind the 3D ridges and
 * outside the tour and studio windows. Author links to the source file, licence to
 * its deed. Positioned by the caller so it never sits under panels or pills.
 */
import { LICENCE_URL, valleyPanorama } from "@/lib/assets";
import { cx } from "@/lib/cx";

const link = "underline-offset-2 transition-colors hover:text-alabaster hover:underline";

export function BackdropCredit({ className }: { className?: string }) {
  const c = valleyPanorama.credit;
  return (
    <p className={cx("spec pointer-events-auto max-w-[17rem] bg-navy-deep/75 px-2 py-1 text-[9px] leading-[1.55] text-alabaster/85 backdrop-blur-sm", className)}>
      Backdrop:{" "}
      <a href={c.url} target="_blank" rel="noopener noreferrer" className={link}>
        {c.author}
      </a>
      ,{" "}
      <a href={LICENCE_URL[c.license]} target="_blank" rel="noopener noreferrer license" className={link}>
        {c.license}
      </a>{" "}
      · representative, not the site
    </p>
  );
}
