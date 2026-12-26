"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { parseResidencesParams } from "@/lib/route-params";
import { useResidences } from "./residences-store";

/**
 * Reads ?type, ?level, ?status and ?unit into the residences view. It renders nothing:
 * the page wraps it in its own <Suspense>, so the explorer around it is prerendered in
 * its default state and only this reader waits for the address on the client.
 * Runs again whenever the address changes (links, Back/Forward, a re-shown route).
 */
export function ResidencesAddress() {
  const params = useSearchParams();
  useEffect(() => {
    useResidences.getState().applyAddress(parseResidencesParams(new URLSearchParams(params.toString())));
  }, [params]);
  return null;
}
