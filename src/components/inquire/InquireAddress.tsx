"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { parseInquireParams } from "@/lib/route-params";
import { useInquiry } from "./inquiry-store";

const KEYS = ["intent", "design", "d", "unit"];

/**
 * Reads ?intent, ?design (or the Studio's ?d) and ?unit into the inquiry. Renders
 * nothing: the page wraps it in its own <Suspense>, so the form around it is fully
 * prerendered and only this reader waits for the address on the client.
 */
export function InquireAddress() {
  const params = useSearchParams();
  useEffect(() => {
    const search = new URLSearchParams(params.toString());
    useInquiry.getState().applyAddress(parseInquireParams(search), KEYS.some((k) => search.has(k)));
  }, [params]);
  return null;
}
