/**
 * Inquiry adapter: the single place a real delivery plugs in.
 *
 * DEMO MODE. Nothing leaves the browser. submitInquiry() builds the typed payload, waits
 * briefly and returns a booking reference with `delivered: false`; no request is made,
 * nothing is stored and nothing is logged (no personal data ever reaches the console).
 * The UI says so plainly and never claims that an email or message was sent.
 *
 * To go live, replace the body of `deliver()` with one of:
 *   - a Server Action or Route Handler that sends through Resend (concierge + visitor
 *     confirmation emails), keeping the API key server-side;
 *   - a CRM create-lead call (e.g. the client's CRM REST API) from that server code;
 *   - a signed webhook POST to the client's automation endpoint.
 * Then set INQUIRY_MODE to "live" and update the confirmation copy in InquiryDesk.
 */
import type { InquiryIntent } from "./routes";

export type InquiryMode = "demo" | "live";
export const INQUIRY_MODE: InquiryMode = "demo";

export type ContactPreference = "phone" | "whatsapp" | "email";
export type VisitWindow = "morning" | "midday" | "afternoon";

export const INTENT_LABELS: Record<InquiryIntent, string> = {
  "on-site": "On-site viewing, Narendra Nagar",
  virtual: "Virtual 360° guided tour",
  "price-sheet": "Price sheet request",
};

export const CONTACT_LABELS: Record<ContactPreference, string> = {
  phone: "Phone",
  whatsapp: "WhatsApp",
  email: "Email",
};

/** Within the concierge desk's hours (10:00 – 19:00 IST). */
export const VISIT_WINDOWS: { id: VisitWindow; label: string; range: string }[] = [
  { id: "morning", label: "Morning", range: "10:00 – 12:00 IST" },
  { id: "midday", label: "Midday", range: "12:00 – 15:00 IST" },
  { id: "afternoon", label: "Afternoon", range: "15:00 – 19:00 IST" },
];

/** True for intents that book a time (on-site and virtual). */
export const needsVisit = (intent: InquiryIntent) => intent !== "price-sheet";

export interface InquiryDraft {
  name: string;
  email: string;
  phone: string;
  contact: ContactPreference;
  /** yyyy-mm-dd, local. */
  date: string;
  window: VisitWindow | "";
  notes: string;
  consent: boolean;
}

export const EMPTY_DRAFT: InquiryDraft = { name: "", email: "", phone: "", contact: "phone", date: "", window: "", notes: "", consent: false };

export const NOTES_MAX = 800;

export type InquiryField = keyof InquiryDraft;
export type InquiryErrors = Partial<Record<InquiryField, string>>;

/** Indian mobile numbers (+91 / 91 / 0 prefix optional) or any international number in E.164 form. */
export function normalisePhone(raw: string): string | null {
  const compact = raw.replace(/[\s\-().]/g, "");
  const india = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(compact);
  if (india) return `+91 ${india[1].slice(0, 5)} ${india[1].slice(5)}`;
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
  return null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Local date as yyyy-mm-dd (the <input type="date"> format). */
export function isoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Field errors, in form order. `today` is passed in so validation is pure. */
export function validateInquiry(draft: InquiryDraft, intent: InquiryIntent, today: string): InquiryErrors {
  const errors: InquiryErrors = {};
  if (draft.name.trim().length < 2) errors.name = "Enter your name.";
  if (!EMAIL.test(draft.email.trim())) errors.email = "Enter an email address, like name@example.com.";
  const phone = draft.phone.trim();
  if (draft.contact !== "email" && !phone) errors.phone = `Enter a mobile number for ${CONTACT_LABELS[draft.contact]}.`;
  else if (phone && !normalisePhone(phone)) errors.phone = "Enter a 10-digit Indian mobile (optionally +91), or an international number starting with +.";
  if (needsVisit(intent)) {
    if (!draft.date) errors.date = "Choose a preferred date.";
    else if (draft.date < today) errors.date = "Choose today or a later date.";
    if (!draft.window) errors.window = "Choose a time window.";
  }
  if (draft.notes.length > NOTES_MAX) errors.notes = `Keep notes under ${NOTES_MAX} characters.`;
  if (!draft.consent) errors.consent = "Please agree to be contacted about this inquiry.";
  return errors;
}

export interface InquiryAttachments {
  /** Residence id, e.g. "302" or "ph-502". */
  unitId: string | null;
  /** Decor Studio share code and its human reference (SK-XXXXXXX). */
  design: { code: string; reference: string } | null;
}

export interface InquiryPayload {
  mode: InquiryMode;
  intent: InquiryIntent;
  contact: { name: string; email: string; phone: string | null; preference: ContactPreference };
  visit: { date: string; window: VisitWindow } | null;
  notes: string | null;
  attachments: InquiryAttachments;
  source: "/inquire";
  createdAt: string;
}

export function buildPayload(draft: InquiryDraft, intent: InquiryIntent, attachments: InquiryAttachments, now = new Date()): InquiryPayload {
  const phone = draft.phone.trim() ? normalisePhone(draft.phone) : null;
  return {
    mode: INQUIRY_MODE,
    intent,
    contact: { name: draft.name.trim(), email: draft.email.trim().toLowerCase(), phone, preference: draft.contact },
    visit: needsVisit(intent) && draft.date && draft.window ? { date: draft.date, window: draft.window } : null,
    notes: draft.notes.trim() || null,
    attachments,
    source: "/inquire",
    createdAt: now.toISOString(),
  };
}

/** Unambiguous characters only (no 0/O, 1/I/L). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Booking reference, e.g. SKN-261226-7KQ4: date stamp plus four random characters. */
export function createReference(now = new Date()): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const tail = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  const stamp = isoDay(now).slice(2).replaceAll("-", "");
  return `SKN-${stamp}-${tail}`;
}

export interface InquiryResult {
  ok: true;
  mode: InquiryMode;
  reference: string;
  /** False in demo mode: nothing was sent to anyone. */
  delivered: boolean;
  payload: InquiryPayload;
}

/** Demo delivery: no network, no storage, no logging. Replace for the live hookup (see top of file). */
async function deliver(payload: InquiryPayload): Promise<{ delivered: boolean }> {
  void payload;
  await new Promise((resolve) => setTimeout(resolve, 900));
  return { delivered: false };
}

export async function submitInquiry(payload: InquiryPayload): Promise<InquiryResult> {
  const { delivered } = await deliver(payload);
  return { ok: true, mode: INQUIRY_MODE, reference: createReference(new Date(payload.createdAt)), delivered, payload };
}
