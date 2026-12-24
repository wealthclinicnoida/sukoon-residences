import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Band label: mono index, a short hairline, then the section name. */
export function Eyebrow({ index, children, className }: { index: string; children: ReactNode; className?: string }) {
  return (
    <p className={cx("spec flex items-center gap-4 text-[11px] uppercase tracking-[0.24em]", className)}>
      <span>{index}</span>
      <span aria-hidden="true" className="h-px w-10 bg-current opacity-40" />
      <span>{children}</span>
    </p>
  );
}
