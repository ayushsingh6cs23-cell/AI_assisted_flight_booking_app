"use client";

/**
 * Autofill store: a tiny client-side event bus that types values into the
 * booking form field by field (~25 ms per character) with a sky-blue glow.
 *
 * Public API (used by the "Autofill from profile" button today and by the
 * AI agent chat panel in Phase 5):
 *
 *   import { fillBookingForm, fillFromTraveller, useAutofillStore } from "@/lib/autofill";
 *   await fillBookingForm({ travellerIndex: 0, fields: { firstName: "Aarav", ... }, contact: { email, phone } });
 *   await fillFromTraveller(0, savedTraveller);           // convenience
 *   const { filling, activeKey, fill, cancel } = useAutofillStore();
 *
 * Requests made before a booking form is on screen are queued and run as
 * soon as one registers (e.g. the agent navigates to /book/[id] and fills).
 */
import { useSyncExternalStore } from "react";
import { PASSENGER_FIELDS, type ContactField, type PassengerField } from "./validation";

export type FillRequest = {
  /** 0-based passenger index on the booking form */
  travellerIndex: number;
  fields: Partial<Record<PassengerField, string>>;
  /** optional contact block values */
  contact?: Partial<Record<ContactField, string>>;
  /** saved traveller id this passenger came from (linked on the booking) */
  travellerId?: string | null;
  /** ms per character, default 25 */
  speedMs?: number;
};

export type FillResult = { ok: boolean; filled: string[]; reason?: string };

/** What the booking form gives the store so it can write into its state. */
export type BookingFormAdapter = {
  passengerCount: () => number;
  setPassengerField: (index: number, field: PassengerField, value: string) => void;
  setContactField: (field: ContactField, value: string) => void;
  setTravellerId?: (index: number, id: string | null) => void;
  /** false for fields the form does not show (e.g. passport on domestic flights) */
  hasField?: (field: PassengerField) => boolean;
};

/** Saved-traveller shape (matches /api/travellers). */
export type SavedTraveller = {
  id: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  email: string;
  phone: string;
  passport: string;
  isPrimary?: boolean;
};

type State = { filling: boolean; activeKey: string | null; queued: number };

// DOM ids shared with the form so the store can scroll fields into view
export const passengerFieldId = (i: number, f: PassengerField) => `bf-p${i}-${f}`;
export const contactFieldId = (f: ContactField) => `bf-c-${f}`;

const INSTANT_FIELDS = new Set<string>(["dob", "gender"]); // inputs that can't take partial text

let state: State = { filling: false, activeKey: null, queued: 0 };
const listeners = new Set<() => void>();
let adapter: BookingFormAdapter | null = null;
let running = false;
let abortToken = 0;
const queue: Array<{ req: FillRequest; resolve: (r: FillResult) => void; timer: ReturnType<typeof setTimeout> }> = [];

function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function reveal(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top < 90 || r.bottom > window.innerHeight - 40) el.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function typeValue(key: string, domId: string, value: string, speed: number, write: (v: string) => void, token: number) {
  setState({ activeKey: key });
  reveal(domId);
  if (INSTANT_FIELDS.has(key.split(".").pop()!)) {
    await sleep(120);
    write(value);
    await sleep(220);
  } else {
    write("");
    for (let k = 1; k <= value.length; k++) {
      if (token !== abortToken) return false;
      write(value.slice(0, k));
      await sleep(speed);
    }
    await sleep(90);
  }
  return token === abortToken;
}

async function runJob(req: FillRequest): Promise<FillResult> {
  const a = adapter!;
  const filled: string[] = [];
  if (req.travellerIndex < 0 || req.travellerIndex >= a.passengerCount()) {
    return { ok: false, filled, reason: `This booking has ${a.passengerCount()} traveller(s); there is no traveller #${req.travellerIndex + 1}` };
  }
  const speed = req.speedMs ?? 25;
  const token = abortToken;
  const i = req.travellerIndex;
  a.setTravellerId?.(i, req.travellerId ?? null);

  for (const f of PASSENGER_FIELDS) {
    const v = req.fields[f];
    if (v === undefined || v === null) continue;
    if (a.hasField && !a.hasField(f)) continue;
    const ok = await typeValue(`p${i}.${f}`, passengerFieldId(i, f), String(v), speed, (x) => a.setPassengerField(i, f, x), token);
    if (!ok) return { ok: false, filled, reason: "cancelled" };
    filled.push(`passenger${i + 1}.${f}`);
  }
  for (const f of ["email", "phone"] as ContactField[]) {
    const v = req.contact?.[f];
    if (v === undefined || v === null) continue;
    const ok = await typeValue(`c.${f}`, contactFieldId(f), String(v), speed, (x) => a.setContactField(f, x), token);
    if (!ok) return { ok: false, filled, reason: "cancelled" };
    filled.push(`contact.${f}`);
  }
  return { ok: true, filled };
}

async function processQueue() {
  if (running || !adapter) return;
  running = true;
  setState({ filling: true });
  while (queue.length && adapter) {
    const job = queue.shift()!;
    clearTimeout(job.timer);
    setState({ queued: queue.length });
    try {
      job.resolve(await runJob(job.req));
    } catch (e) {
      job.resolve({ ok: false, filled: [], reason: (e as Error).message });
    }
  }
  running = false;
  setState({ filling: false, activeKey: null, queued: queue.length });
}

/** Queue a fill. Resolves when the typing animation for this request has finished. */
export function fillBookingForm(req: FillRequest): Promise<FillResult> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const idx = queue.findIndex((q) => q.timer === timer);
      if (idx >= 0) {
        queue.splice(idx, 1);
        setState({ queued: queue.length });
        resolve({ ok: false, filled: [], reason: "No booking form is open" });
      }
    }, 20_000);
    queue.push({ req, resolve, timer });
    setState({ queued: queue.length });
    void processQueue();
  });
}

export function travellerToFields(t: SavedTraveller, opts: { includePassport?: boolean } = {}) {
  const fields: Partial<Record<PassengerField, string>> = {
    firstName: t.firstName,
    lastName: t.lastName === "-" ? "" : t.lastName,
    dob: t.dob,
    gender: t.gender === "MALE" || t.gender === "FEMALE" || t.gender === "OTHER" ? t.gender : "",
    email: t.email,
    phone: t.phone,
  };
  if (opts.includePassport !== false && t.passport) fields.passport = t.passport;
  return fields;
}

/** Fill passenger `index` from a saved traveller (and the contact block if asked). */
export function fillFromTraveller(index: number, t: SavedTraveller, opts: { withContact?: boolean; speedMs?: number } = {}) {
  return fillBookingForm({
    travellerIndex: index,
    travellerId: t.id,
    fields: travellerToFields(t),
    contact: opts.withContact ? { email: t.email, phone: t.phone } : undefined,
    speedMs: opts.speedMs,
  });
}

/** Stop the current animation and drop anything queued. */
export function cancelAutofill() {
  abortToken++;
  for (const q of queue.splice(0)) {
    clearTimeout(q.timer);
    q.resolve({ ok: false, filled: [], reason: "cancelled" });
  }
  setState({ queued: 0 });
}

/** The booking form calls this on mount; returns an unregister function. */
export function registerBookingForm(a: BookingFormAdapter) {
  adapter = a;
  void processQueue();
  return () => {
    if (adapter === a) {
      adapter = null;
      abortToken++;
    }
  };
}

export function isBookingFormOpen() {
  return adapter !== null;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => state;
const SERVER_STATE: State = { filling: false, activeKey: null, queued: 0 };

export function useAutofillStore() {
  const s = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_STATE);
  return { ...s, fill: fillBookingForm, fillFromTraveller, cancel: cancelAutofill };
}
