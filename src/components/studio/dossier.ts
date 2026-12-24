/**
 * Sanctuary Dossier: a one-page A4 PDF of the visitor's design, built on demand.
 * jsPDF is imported dynamically on click, so it never weighs on the /studio chunk.
 *
 * jsPDF's built-in Helvetica/Times use WinAnsi encoding: no ₹ or U+2212 minus.
 * Every string passes through `ansi()`, and money is written "INR 4,20,000".
 */
import { getStudioRoom, getTheme, kelvinStops, pricingNote, timesOfDay, type DesignConfig } from "@/data/customizer";
import { project } from "@/data/project";
import { getUnit } from "@/data/residences";
import { logo } from "@/lib/assets";
import { designReference, encodeDesign } from "@/lib/design-code";
import { formatKelvin } from "@/lib/format";
import { studioHref } from "@/lib/routes";
import { investmentFor } from "./pricing";

const NAVY = "#071224";
const BRONZE = "#A88B5D";
const ALABASTER = "#F4F1EA";
const INK = "#161513";
const MUTED = "#5F5B53";
const HAIRLINE = "#D9D2C4";

/** Latin-1 survives WinAnsi as is; map the few typographic characters we use, drop the rest. */
export function ansi(text: string): string {
  return text
    .replace(/₹\s?/g, "INR ")
    .replace(/[\u2212\u2012\u2013\u2014\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2248/g, "~")
    .replace(/[\u00A0\u202F]/g, " ")
    .split("")
    .filter((ch) => ch.charCodeAt(0) <= 0xff)
    .join("");
}

const grouping = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr = (n: number) => `INR ${grouping.format(Math.round(Math.abs(n)))}`;
const delta = (n: number) => (Math.round(n) === 0 ? "Included" : `${n > 0 ? "+" : "-"}${inr(n)}`);

async function crestDataUrl(): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = logo.gold.src;
    await img.decode();
    const w = 360;
    const h = Math.round((w * img.naturalHeight) / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return { data: canvas.toDataURL("image/png"), w, h };
  } catch {
    // The dossier still works without the crest.
    return null;
  }
}

export interface DossierInput {
  design: DesignConfig;
  /** Absolute share link back to this design. */
  shareUrl: string;
}

export async function downloadDossier({ design, shareUrl }: DossierInput): Promise<void> {
  const [{ jsPDF }, crest] = await Promise.all([import("jspdf"), crestDataUrl()]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 18;
  const room = getStudioRoom(design.room);
  const unit = design.unitId ? getUnit(design.unitId) : undefined;
  const reference = designReference(design);
  const money = investmentFor(design);
  const items = money.items;
  const upgrades = money.upgradesInr;
  const time = timesOfDay.find((t) => t.id === design.timeOfDay)?.label ?? design.timeOfDay;
  const stop = [...kelvinStops].sort((a, b) => Math.abs(a.kelvin - design.kelvin) - Math.abs(b.kelvin - design.kelvin))[0];
  const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(new Date());

  doc.setProperties({ title: `Sanctuary Dossier ${reference}`, subject: `${project.plainName} Decor Studio`, author: project.plainName, creator: project.plainName });

  const text = (value: string, x: number, y: number, opts?: Parameters<typeof doc.text>[3]) => doc.text(ansi(value), x, y, opts);
  const hairline = (y: number, color = HAIRLINE) => {
    doc.setDrawColor(color);
    doc.setLineWidth(0.2);
    doc.line(M, y, W - M, y);
  };

  /* Navy band: crest, lockup, reference */
  doc.setFillColor(NAVY);
  doc.rect(0, 0, W, 46, "F");
  let lockupX = M;
  if (crest) {
    const ch = 21;
    const cw = (ch * crest.w) / crest.h;
    doc.addImage(crest.data, "PNG", M, 12.5, cw, ch);
    lockupX = M + cw + 7;
  }
  doc.setTextColor(ALABASTER);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  text(project.wordmark.primary, lockupX, 21, { charSpace: 2.2 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  text(project.wordmark.secondary, lockupX, 27.5, { charSpace: 2.1 });
  doc.setFontSize(7.5);
  doc.setTextColor("#C9C3B6");
  text(`${project.positioning} · ${project.locality} · ${project.city}`, lockupX, 35, { charSpace: 0.6 });

  doc.setTextColor(BRONZE);
  doc.setFontSize(7.5);
  text("SANCTUARY DOSSIER", W - M, 19, { align: "right", charSpace: 1.4 });
  doc.setTextColor(ALABASTER);
  doc.setFont("courier", "normal");
  doc.setFontSize(13);
  text(reference, W - M, 27.5, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor("#C9C3B6");
  text(date, W - M, 35, { align: "right" });

  /* Title and meta */
  let y = 62;
  doc.setTextColor(NAVY);
  doc.setFont("times", "normal");
  doc.setFontSize(24);
  text(room.name, M, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(MUTED);
  text(room.description, M, y);

  y += 9;
  const meta: [string, string][] = [
    ["Room", `${room.name} · ${room.floorAreaSqft} sq.ft.`],
    ["Theme", design.theme ? getTheme(design.theme).name : "Custom selection"],
    ["Residence", unit ? `Residence ${unit.code}` : "Sky Villa show residence"],
    ["Lighting", `${time} · ${formatKelvin(design.kelvin)} (${stop.label})`],
  ];
  const colW = (W - 2 * M) / 4;
  meta.forEach(([label, value], i) => {
    const x = M + i * colW;
    doc.setFontSize(6.5);
    doc.setTextColor(BRONZE);
    text(label.toUpperCase(), x, y, { charSpace: 1 });
    doc.setFontSize(8.5);
    doc.setTextColor(INK);
    const lines = doc.splitTextToSize(ansi(value), colW - 4) as string[];
    doc.text(lines, x, y + 5);
  });

  /* Ledger */
  y += 20;
  hairline(y, NAVY);
  y += 6;
  const cols = { layer: M, selection: M + 38, qty: M + 112, delta: W - M };
  doc.setFontSize(6.5);
  doc.setTextColor(BRONZE);
  text("LAYER", cols.layer, y, { charSpace: 1 });
  text("SELECTION", cols.selection, y, { charSpace: 1 });
  text("QUANTITY", cols.qty, y, { charSpace: 1 });
  text("INDICATIVE DELTA", cols.delta, y, { align: "right", charSpace: 1 });
  y += 3;
  hairline(y);
  for (const item of items) {
    y += 7;
    doc.setFontSize(8.5);
    doc.setTextColor(INK);
    text(item.layer, cols.layer, y);
    text(item.selection, cols.selection, y);
    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    text(item.quantity, cols.qty, y);
    text(delta(item.deltaInr), cols.delta, y, { align: "right" });
    doc.setFont("helvetica", "normal");
    y += 3;
    hairline(y);
  }

  /* Totals */
  y += 10;
  const total = (label: string, value: string, strong = false) => {
    doc.setFont("helvetica", strong ? "bold" : "normal");
    doc.setFontSize(strong ? 10 : 8.5);
    doc.setTextColor(strong ? NAVY : INK);
    text(label, cols.selection, y);
    doc.setFont("courier", strong ? "bold" : "normal");
    text(value, cols.delta, y, { align: "right" });
    y += strong ? 8 : 6;
  };
  total(`${money.baseLabel} (indicative price)`, inr(money.baseInr));
  total("Indicative Upgrade Estimate", Math.round(upgrades) === 0 ? "INR 0" : `${upgrades > 0 ? "+" : "-"}${inr(upgrades)}`);
  total(money.baseIsFrom ? "Indicative total, from" : "Indicative total", inr(money.totalInr), true);
  doc.setFont("helvetica", "normal");

  /* Notes */
  y += 4;
  hairline(y);
  y += 7;
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED);
  const notes = [pricingNote.note, project.disclaimer, project.rera.label];
  for (const note of notes) {
    const lines = doc.splitTextToSize(ansi(note), W - 2 * M) as string[];
    doc.text(lines, M, y);
    y += lines.length * 3.6 + 2.5;
  }

  /* Concierge and share link, pinned to the foot of the page */
  let fy = H - 40;
  hairline(fy, NAVY);
  fy += 7;
  doc.setFontSize(6.5);
  doc.setTextColor(BRONZE);
  text("CONCIERGE", M, fy, { charSpace: 1 });
  text("REOPEN THIS DESIGN", W / 2 + 4, fy, { charSpace: 1 });
  fy += 5;
  doc.setFontSize(8.5);
  doc.setTextColor(INK);
  const c = project.concierge;
  text(c.name, M, fy);
  text(`${c.email} · ${c.phone}`, M, fy + 4.5);
  text(c.hours, M, fy + 9);
  doc.setFontSize(7);
  doc.setTextColor(MUTED);
  text("Placeholder contact details, to be confirmed by the developer.", M, fy + 13.5);
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.setTextColor(NAVY);
  const link = doc.splitTextToSize(shareUrl, W / 2 - M - 4) as string[];
  doc.text(link, W / 2 + 4, fy);
  doc.setFont("helvetica", "normal");

  doc.save(`Sukoon-Sanctuary-Dossier-${reference}.pdf`);
}

/** Absolute share URL for a design (the room travels in the code too, but reads better in the address). */
export function shareUrlFor(design: DesignConfig, origin: string): string {
  return `${origin}${studioHref({ room: design.room, design: encodeDesign(design) })}`;
}
