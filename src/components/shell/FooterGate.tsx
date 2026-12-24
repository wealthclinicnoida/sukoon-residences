"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { appRoutes } from "@/lib/routes";

/** The footer is a server component; this gate only decides whether it shows. Full-viewport app routes have none. */
export function FooterGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return appRoutes.has(pathname) ? null : children;
}
