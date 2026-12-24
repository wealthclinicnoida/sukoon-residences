/**
 * The Cmd/Ctrl + K index. Built on the server from the typed data and passed to the
 * client palette as plain props, so the data modules stay out of the client bundle.
 */
import type { Route } from "next";
import { standardConfig, themes } from "@/data/customizer";
import { typologies } from "@/data/residences";
import { tourScenes } from "@/data/tours";
import { encodeDesign } from "./design-code";
import { formatArea } from "./format";
import { exploreHref, inquireHref, primaryNav, residencesHref, studioHref } from "./routes";

export type CommandGroup = "Pages" | "360° Rooms" | "Residences" | "Decor Themes" | "Actions";

export type CommandAction = "open-saved" | "toggle-sound";

export interface CommandItem {
  id: string;
  group: CommandGroup;
  label: string;
  hint: string;
  /** Extra search terms. */
  keywords: string;
  href?: Route;
  action?: CommandAction;
}

export function buildCommandItems(): CommandItem[] {
  const pages: CommandItem[] = [
    { id: "page-home", group: "Pages", label: "Home", hint: "Sukoon Residences", keywords: "landing start overview", href: "/" },
    ...primaryNav.map((n) => ({ id: `page-${n.href}`, group: "Pages" as const, label: n.label, hint: n.href, keywords: n.label.toLowerCase(), href: n.href })),
    { id: "page-floors", group: "Pages", label: "Floor Plates", hint: "F1–F5 · live availability", keywords: "floor level plate availability inventory aaroha f1 f2 f3 f4 f5 penthouse", href: exploreHref({ view: "level", level: "F3" }) },
    { id: "page-cutaway", group: "Pages", label: "Sky Villa Cutaway", hint: "Isometric show residence", keywords: "cutaway isometric sky villa rooms rehan", href: exploreHref({ view: "cutaway", level: "sky-villa-lower" }) },
    { id: "page-inquire", group: "Pages", label: "Private Viewing", hint: "Concierge appointment", keywords: "inquire enquiry contact visit appointment price sheet", href: inquireHref({ intent: "on-site" }) },
  ];

  const rooms: CommandItem[] = tourScenes.map((s) => ({
    id: `scene-${s.id}`,
    group: "360° Rooms",
    label: s.name,
    hint: `360° · ${s.level === "sky-villa-upper" ? "Sky Villa upper" : "Sky Villa lower"}`,
    keywords: `${s.shortName} panorama room tour ${s.description}`.toLowerCase(),
    href: exploreHref({ view: "scene", scene: s.id }),
  }));

  const residences: CommandItem[] = typologies.map((t) => ({
    id: `typology-${t.id}`,
    group: "Residences",
    label: t.name,
    hint: `${t.bhkLabel} · ${formatArea(t.carpetSqft)} carpet`,
    keywords: `${t.bhkLabel} ${t.filter} ${t.tagline}`.toLowerCase(),
    href: residencesHref({ filter: t.filter }),
  }));

  const decor: CommandItem[] = themes.map((t) => ({
    id: `theme-${t.id}`,
    group: "Decor Themes",
    label: t.name,
    hint: t.mood,
    keywords: `${t.description} decor interior theme studio`.toLowerCase(),
    href: studioHref({ room: "living-pavilion", design: encodeDesign({ ...standardConfig, ...t.layers, theme: t.id }) }),
  }));

  const actions: CommandItem[] = [
    { id: "action-saved", group: "Actions", label: "Saved Sanctuaries", hint: "Your saved designs", keywords: "saved designs presets drawer favourites", action: "open-saved" },
    { id: "action-sound", group: "Actions", label: "Ambient Sound", hint: "Wind, river, singing bowl", keywords: "audio sound music ambient mute unmute", action: "toggle-sound" },
  ];

  return [...pages, ...rooms, ...residences, ...decor, ...actions];
}
