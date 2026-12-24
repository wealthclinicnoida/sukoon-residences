/**
 * Project identity, brand lines and site-level figures.
 *
 * Brand lines are verbatim from `Sukoon Branding.pdf`. Site figures, contact
 * details and registration status are DEMO PLACEHOLDERS until the client confirms them.
 */
import type { PlaceholderNote } from "./types";

export const project = {
  name: "Sukoon",
  /** Lockup as set in the deck: SUKOON over RES(I)DENCES. */
  wordmark: { primary: "SUKOON", secondary: "RES(I)DENCES" },
  /** Plain-text name for metadata and screen readers. */
  plainName: "Sukoon Residences",
  positioning: "Wellness Living",
  city: "Rishikesh",
  region: "Uttarakhand, India",

  /**
   * Campaign lines. Deck options: (1) RECLA(I)M YOUR LIFE / YOUR SANCTUARY,
   * (2) BOUNDLESS SPACE GROUNDED SOUL + A WORLD TO LIVE IN A WORLD WITHIN,
   * (3) The joy of doing nothing and feeling everything.
   */
  lines: {
    hero: "Boundless Space. Grounded Soul.",
    manifesto: "A World to Live In. A World Within.",
    pause: "The joy of doing nothing and feeling everything.",
    /** Deck slides 5–6. */
    tourInvite: { lead: "RECLA(I)M", sub: "Your Life" },
    /** Deck slides 7–8. */
    studioInvite: { lead: "RECLA(I)M", sub: "Your Sanctuary" },
  },

  /**
   * The empty pause brackets "( )" are a motion device only (preloader, dividers,
   * loading states). Written headlines always use the deck spelling RECLA(I)M.
   */
  pauseDevice: "( )",

  /**
   * `1001` appeared in the build brief but is not in the brand deck.
   * Hidden from the UI until the client confirms what it means.
   */
  editionMark: { value: "1001", display: false, placeholder: true, note: "Not in brand deck. Confirm meaning (plot, altitude, residence code) before showing." },

  rera: {
    status: "pending" as const,
    label: "RERA: Pending Official Registration",
    number: null as string | null,
    placeholder: true,
    note: "Replace with the UK RERA registration number once issued.",
  },

  /** Indicative masterplan figures for the manifesto ledger. */
  siteFigures: [
    { id: "site", label: "Site area", value: "4.2", unit: "acres" },
    { id: "open", label: "Open landscape", value: "72", unit: "%" },
    { id: "elevation", label: "Elevation", value: "≈ 410", unit: "m a.s.l." },
    { id: "levels", label: "Built levels", value: "9", unit: "incl. courtyard" },
  ],
  siteFiguresNote: { placeholder: true, note: "Indicative masterplan data. Awaiting approved site plan." } satisfies PlaceholderNote,

  concierge: {
    name: "Sukoon Private Concierge",
    email: "concierge@sukoon-residences.example",
    phone: "+91 00000 00000",
    hours: "10:00 – 19:00 IST, daily",
    experienceCentre: "Tapovan, Rishikesh (address to be confirmed)",
    placeholder: true,
    note: "Placeholder contact details. The .example domain is reserved and never routes.",
  },

  disclaimer:
    "All specifications, areas, prices, distances, imagery and inventory shown are indicative demo data pending official client inputs and RERA registration. Visualisations are artist's impressions.",
} as const;

export type Project = typeof project;

/** Public site URL for metadata. Set NEXT_PUBLIC_SITE_URL in production. */
export function siteUrl(): URL {
  return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
}
