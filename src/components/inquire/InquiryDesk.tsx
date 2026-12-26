"use client";

import { ArrowLeft, ArrowRight, Check, Info, LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode, type Ref } from "react";
import { monoLabel } from "@/components/ui/chips";
import { cta } from "@/components/ui/cta";
import { getTypology, getUnit } from "@/data/residences";
import { encodeDesign, designReference } from "@/lib/design-code";
import {
  buildPayload,
  CONTACT_LABELS,
  EMPTY_DRAFT,
  INTENT_LABELS,
  isoDay,
  needsVisit,
  NOTES_MAX,
  submitInquiry,
  validateInquiry,
  VISIT_WINDOWS,
  type ContactPreference,
  type InquiryDraft,
  type InquiryField,
  type InquiryResult,
} from "@/lib/inquiry";
import type { InquiryIntent } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { Attachments, describeDesign } from "./Attachments";
import { useInquiry } from "./inquiry-store";

const INTENTS: { id: InquiryIntent; title: string; body: string }[] = [
  { id: "on-site", title: "On-site viewing", body: "Walk the site and the show residence in Narendra Nagar with the concierge." },
  { id: "virtual", title: "Virtual 360° guided tour", body: "A guided walkthrough of the show residence over video, at a time that suits you." },
  { id: "price-sheet", title: "Price sheet", body: "The current indicative price sheet and availability, for the residences you name." },
];

const CONTACTS: ContactPreference[] = ["phone", "whatsapp", "email"];
const FIELD_ORDER: InquiryField[] = ["name", "email", "phone", "contact", "date", "window", "notes", "consent"];

const noop = () => () => {};
/** Today's local date on the client; empty during prerender (used only for the date picker's minimum). */
const useToday = () =>
  useSyncExternalStore(
    noop,
    () => isoDay(new Date()),
    () => "",
  );

const input =
  "h-12 w-full border border-ink/25 bg-transparent px-3.5 text-[15px] outline-none transition-colors placeholder:text-taupe hover:border-ink/50 focus-visible:border-ink aria-invalid:border-[#9B3D2E] aria-invalid:bg-[#9B3D2E]/[0.04]";
const labelClass = "block text-[13px] text-ink";
const hintClass = "mt-1.5 block text-[11.5px] text-taupe-text";
const errorClass = "mt-1.5 block text-[12px] text-[#9B3D2E]";

interface Snapshot {
  intent: InquiryIntent;
  name: string;
  contact: ContactPreference;
  reach: string;
  visit: string | null;
  residence: string | null;
  design: string | null;
}

const visitDate = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/**
 * The concierge form. Intent (from ?intent=), attachments (?design= / ?d= / ?unit=, saved
 * designs, any residence), contact details with India-friendly phone validation, a
 * preferred date and window for visits, and notes. Errors are inline and announced
 * (aria-invalid + aria-describedby, plus a summary on submit).
 *
 * Submission goes through src/lib/inquiry.ts, which is in DEMO MODE: nothing is sent and
 * the confirmation says so. The draft survives route switches (React <Activity> keeps
 * this state); a confirmation does not: once submitted, hiding the route clears it.
 */
export function InquiryDesk({ aside }: { aside: ReactNode }) {
  const id = useId();
  const fid = (f: InquiryField) => `${id}-${f}`;
  const today = useToday();
  const intent = useInquiry((s) => s.intent);
  const setIntent = useInquiry((s) => s.setIntent);

  const [draft, setDraft] = useState<InquiryDraft>(EMPTY_DRAFT);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ result: InquiryResult; snapshot: Snapshot } | null>(null);
  const submittedRef = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLHeadingElement>(null);

  // Keep the draft across route switches, but never show a stale confirmation: when the
  // route is hidden after a submission, clear it (layout cleanup runs on <Activity> hide).
  useLayoutEffect(
    () => () => {
      if (!submittedRef.current) return;
      submittedRef.current = false;
      setDone(null);
    },
    [],
  );

  useEffect(() => {
    if (done) confirmRef.current?.focus();
  }, [done]);

  const errors = attempted ? validateInquiry(draft, intent, today) : {};
  const errorList = FIELD_ORDER.filter((f) => errors[f]);
  const set = <K extends keyof InquiryDraft>(key: K, value: InquiryDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const describedBy = (f: InquiryField, hint = false) => cx(hint && `${fid(f)}-hint`, errors[f] && `${fid(f)}-error`) || undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const now = new Date();
    const found = validateInquiry(draft, intent, isoDay(now));
    setAttempted(true);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    const { design, unitId } = useInquiry.getState();
    const unit = unitId ? getUnit(unitId) : undefined;
    const d = design ? describeDesign(design.config) : null;
    const payload = buildPayload(draft, intent, { unitId: unit?.id ?? null, design: design ? { code: encodeDesign(design.config), reference: designReference(design.config) } : null }, now);
    const slot = VISIT_WINDOWS.find((w) => w.id === payload.visit?.window);
    const snapshot: Snapshot = {
      intent,
      name: payload.contact.name,
      contact: draft.contact,
      reach: draft.contact === "email" ? payload.contact.email : (payload.contact.phone ?? payload.contact.email),
      visit: payload.visit && slot ? `${visitDate.format(new Date(`${payload.visit.date}T00:00:00`))} · ${slot.label}, ${slot.range}` : null,
      residence: unit ? `Residence ${unit.code} · ${getTypology(unit.typologyId).name}` : null,
      design: d ? `${d.reference} · ${d.theme} · ${d.room} · ${d.upgrade} indicative` : null,
    };
    setSending(true);
    const result = await submitInquiry(payload);
    submittedRef.current = true;
    setSending(false);
    setDone({ result, snapshot });
    setDraft(EMPTY_DRAFT);
    setAttempted(false);
    useInquiry.getState().reset();
  };

  const startOver = () => {
    submittedRef.current = false;
    setDone(null);
  };

  if (done) return <Confirmation ref={confirmRef} done={done} onNew={startOver} aside={aside} />;

  const visit = needsVisit(intent);

  return (
    <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
      <form noValidate onSubmit={submit} aria-label="Inquiry" className="lg:col-span-7">
        {errorList.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className="mb-10 border border-[#9B3D2E]/60 bg-[#9B3D2E]/[0.04] px-5 py-4 outline-none">
            <p className="text-sm text-[#7F3125]">
              {errorList.length === 1 ? "One detail needs attention:" : `${errorList.length} details need attention:`}
            </p>
            <ul className="mt-2 space-y-1 text-[13px]">
              {errorList.map((f) => (
                <li key={f}>
                  <a
                    href={`#${fid(f)}`}
                    className="underline underline-offset-4"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(fid(f))?.focus();
                    }}
                  >
                    {errors[f]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <fieldset>
          <legend className={cx(monoLabel, "text-taupe-text")}>01 · What would you like to arrange?</legend>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {INTENTS.map((o) => (
              <label key={o.id} className="group relative cursor-pointer">
                <input type="radio" name={`${id}-intent`} value={o.id} checked={intent === o.id} onChange={() => setIntent(o.id)} className="peer sr-only" />
                <span className="flex h-full flex-col border border-ink/20 p-4 transition-colors duration-300 group-hover:border-ink/50 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-alabaster peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)]">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-[1.35rem] leading-tight">{o.title}</span>
                    <Check className="mt-1 size-4 shrink-0 opacity-0 transition-opacity group-has-[:checked]:opacity-100" strokeWidth={1.25} aria-hidden="true" />
                  </span>
                  <span className="mt-2 text-[12.5px] leading-relaxed opacity-75">{o.body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-14">
          <legend className={cx(monoLabel, "text-taupe-text")}>02 · Attachments</legend>
          <div className="mt-5">
            <Attachments />
          </div>
        </fieldset>

        <fieldset className="mt-14">
          <legend className={cx(monoLabel, "text-taupe-text")}>03 · Your details</legend>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor={fid("name")} className={labelClass}>
                Full name
              </label>
              <input id={fid("name")} className={cx(input, "mt-2")} autoComplete="name" value={draft.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} aria-describedby={describedBy("name")} aria-required="true" />
              {errors.name && (
                <span id={`${fid("name")}-error`} className={errorClass}>
                  {errors.name}
                </span>
              )}
            </div>
            <div>
              <label htmlFor={fid("email")} className={labelClass}>
                Email
              </label>
              <input id={fid("email")} type="email" inputMode="email" className={cx(input, "mt-2")} autoComplete="email" value={draft.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} aria-describedby={describedBy("email")} aria-required="true" />
              {errors.email && (
                <span id={`${fid("email")}-error`} className={errorClass}>
                  {errors.email}
                </span>
              )}
            </div>
            <div>
              <label htmlFor={fid("phone")} className={labelClass}>
                Mobile {draft.contact === "email" && <span className="text-taupe-text">(optional)</span>}
              </label>
              <input id={fid("phone")} type="tel" inputMode="tel" className={cx(input, "mt-2")} autoComplete="tel" placeholder="+91 98765 43210" value={draft.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errors.phone} aria-describedby={describedBy("phone", true)} aria-required={draft.contact !== "email"} />
              <span id={`${fid("phone")}-hint`} className={hintClass}>
                10-digit Indian mobile, with or without +91; or an international number starting with +.
              </span>
              {errors.phone && (
                <span id={`${fid("phone")}-error`} className={errorClass}>
                  {errors.phone}
                </span>
              )}
            </div>
            <fieldset className="md:col-span-2">
              <legend className={labelClass}>Preferred way to reply</legend>
              <div id={fid("contact")} className="mt-2 flex flex-wrap gap-2">
                {CONTACTS.map((c) => (
                  <label key={c} className="cursor-pointer">
                    <input type="radio" name={`${id}-contact`} value={c} checked={draft.contact === c} onChange={() => set("contact", c)} className="peer sr-only" />
                    <span className="spec inline-flex h-10 items-center border border-ink/25 px-4 text-[10.5px] uppercase tracking-[0.16em] transition-colors hover:border-ink/50 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-alabaster peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)]">
                      {CONTACT_LABELS[c]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </fieldset>

        {visit && (
          <fieldset className="mt-14">
            <legend className={cx(monoLabel, "text-taupe-text")}>04 · {intent === "virtual" ? "Preferred tour time" : "Preferred visit time"}</legend>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div>
                <label htmlFor={fid("date")} className={labelClass}>
                  Date
                </label>
                <input id={fid("date")} type="date" min={today || undefined} className={cx(input, "mt-2")} value={draft.date} onChange={(e) => set("date", e.target.value)} aria-invalid={!!errors.date} aria-describedby={describedBy("date", true)} aria-required="true" />
                <span id={`${fid("date")}-hint`} className={hintClass}>
                  The concierge confirms the final slot with you.
                </span>
                {errors.date && (
                  <span id={`${fid("date")}-error`} className={errorClass}>
                    {errors.date}
                  </span>
                )}
              </div>
              <fieldset aria-describedby={describedBy("window")}>
                <legend className={labelClass}>Time window</legend>
                <div id={fid("window")} tabIndex={-1} className="mt-2 grid grid-cols-3 gap-2 outline-none">
                  {VISIT_WINDOWS.map((w) => (
                    <label key={w.id} className="cursor-pointer">
                      <input type="radio" name={`${id}-window`} value={w.id} checked={draft.window === w.id} onChange={() => set("window", w.id)} className="peer sr-only" />
                      <span
                        className={cx(
                          "flex h-12 flex-col justify-center border px-2.5 transition-colors hover:border-ink/50 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-alabaster peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)]",
                          errors.window ? "border-[#9B3D2E]" : "border-ink/25",
                        )}
                      >
                        <span className="text-[12.5px]">{w.label}</span>
                        <span className="spec text-[9.5px] opacity-70">{w.range.replace(" IST", "")}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.window && (
                  <span id={`${fid("window")}-error`} className={errorClass}>
                    {errors.window}
                  </span>
                )}
              </fieldset>
            </div>
          </fieldset>
        )}

        <fieldset className="mt-14">
          <legend className={cx(monoLabel, "text-taupe-text")}>{visit ? "05" : "04"} · Anything else</legend>
          <div className="mt-5">
            <label htmlFor={fid("notes")} className={labelClass}>
              Notes <span className="text-taupe-text">(optional)</span>
            </label>
            <textarea
              id={fid("notes")}
              rows={4}
              maxLength={NOTES_MAX + 200}
              className={cx(input, "mt-2 h-auto py-3 leading-relaxed")}
              value={draft.notes}
              onChange={(e) => set("notes", e.target.value)}
              aria-invalid={!!errors.notes}
              aria-describedby={describedBy("notes", true)}
              placeholder="Questions, travel plans, who will join you…"
            />
            <span id={`${fid("notes")}-hint`} className={cx(hintClass, "spec text-right", draft.notes.length > NOTES_MAX && "text-[#9B3D2E]")}>
              {draft.notes.length} / {NOTES_MAX}
            </span>
            {errors.notes && (
              <span id={`${fid("notes")}-error`} className={errorClass}>
                {errors.notes}
              </span>
            )}
          </div>

          <div className="mt-6">
            <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-ink-muted">
              <input id={fid("consent")} type="checkbox" checked={draft.consent} onChange={(e) => set("consent", e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#071224]" aria-invalid={!!errors.consent} aria-describedby={describedBy("consent")} aria-required="true" />
              <span>I agree to be contacted by the Sukoon concierge about this inquiry. My details are used for nothing else.</span>
            </label>
            {errors.consent && (
              <span id={`${fid("consent")}-error`} className={errorClass}>
                {errors.consent}
              </span>
            )}
          </div>
        </fieldset>

        <div className="mt-12 flex flex-wrap items-center gap-6 border-t border-ink/80 pt-8">
          <button type="submit" className={cx(cta.dark, "min-w-56")} disabled={sending} aria-disabled={sending}>
            {sending ? (
              <>
                <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={1.25} aria-hidden="true" /> Recording (demo)…
              </>
            ) : (
              <>
                Submit inquiry <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </>
            )}
          </button>
          <p className="flex max-w-sm gap-2 text-[12px] leading-relaxed text-taupe-text">
            <Info className="mt-0.5 size-3.5 shrink-0 text-bronze-deep" strokeWidth={1.25} aria-hidden="true" />
            Demo mode: submitting gives you a booking reference, but nothing is sent to anyone yet.
          </p>
        </div>
      </form>

      <aside className="lg:col-span-4 lg:col-start-9">
        <div className="lg:sticky lg:top-28">{aside}</div>
      </aside>
    </div>
  );
}

function Confirmation({ ref, done, onNew, aside }: { ref: Ref<HTMLHeadingElement>; done: { result: InquiryResult; snapshot: Snapshot }; onNew: () => void; aside: ReactNode }) {
  const { result, snapshot: s } = done;
  const rows: [string, string | null][] = [
    ["Request", INTENT_LABELS[s.intent]],
    ["Name", s.name],
    ["Reply by", `${CONTACT_LABELS[s.contact]} · ${s.reach}`],
    ["Preferred", s.visit],
    ["Residence", s.residence],
    ["Design", s.design],
  ];

  return (
    <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
      <section aria-labelledby="confirm-title" className="lg:col-span-7">
        <p className={cx(monoLabel, "text-taupe-text")}>Demo confirmation</p>
        <h2 id="confirm-title" ref={ref} tabIndex={-1} className="mt-6 font-display text-[clamp(2.2rem,4vw,3.75rem)] leading-[1.02] font-light tracking-display outline-none">
          Your inquiry is recorded, in demo mode.
        </h2>

        <div className="mt-10 border border-ink/80 p-6">
          <p className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>Booking reference</p>
          <p className="spec mt-3 text-[clamp(1.6rem,3vw,2.4rem)] tracking-[0.06em]">{result.reference}</p>
        </div>

        <p role="note" className="mt-6 flex gap-3 border-l-2 border-bronze bg-travertine/60 px-4 py-4 text-[13.5px] leading-relaxed">
          <Info className="mt-0.5 size-4 shrink-0 text-bronze-deep" strokeWidth={1.25} aria-hidden="true" />
          <span>
            <strong className="font-medium">Nothing has been sent.</strong> This site is in demo mode: no email, SMS or WhatsApp message was delivered and the concierge has not been notified. Inquiries go live once the form is connected to the concierge&rsquo;s email service (Resend), CRM or webhook.
          </span>
        </p>

        <dl className="mt-10 border-t border-ink/80">
          {rows
            .filter((r): r is [string, string] => !!r[1])
            .map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-hairline py-3.5">
                <dt className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>{k}</dt>
                <dd className="text-[14px]">{v}</dd>
              </div>
            ))}
        </dl>

        <div className="mt-10 flex flex-wrap gap-3">
          <button type="button" onClick={onNew} className={cta.dark}>
            <Plus className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> New inquiry
          </button>
          <Link href="/" className={cta.ghostDark}>
            <ArrowLeft className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Back to home
          </Link>
        </div>
      </section>

      <aside className="lg:col-span-4 lg:col-start-9">
        <div className="lg:sticky lg:top-28">{aside}</div>
      </aside>
    </div>
  );
}
