/**
 * Agent tools: executed server-side as the logged-in user. Both brains
 * (Gemini function calling and the offline rule-based brain) call these, so
 * they return identical cards and actions.
 *
 * Safety: nothing here moves money. prepare_payment / prepare_cancel only
 * build confirmation cards; the client calls the existing /api/bookings and
 * /api/bookings/[pnr]/cancel endpoints when the user taps the button, and
 * those recompute prices server-side.
 */
import type { UserRow } from "../db";
import { getDb } from "../db";
import { computeBadges, generateFlights, getFlightById, type Flight } from "../flights";
import { getAirport, type Airport } from "../data/airports";
import { TRACKING_ROUTES } from "../data/routes";
import { addDays, CABINS, inr, isValidISODate, todayISO, type Cabin } from "../format";
import { parseDate, resolveCity, TIME_BUCKETS } from "../intent";
import { cashbackFor, fareBreakdown } from "../pricing";
import { buildSearchUrl } from "../urls";
import { bookingOpen, getBookingByPnr, isInternational, listBookings, listTravellers, travellerDTO, walletSummary, type TravellerDTO } from "../bookings";
import { travellerFields } from "../validation";
import { findFlightByNumberNear, FLIGHT_NO_RE, formatDuration, getFlightStatus } from "../tracking";
import type { AgentAction, AgentCard, AgentState } from "./types";

export type ToolCtx = {
  user: UserRow;
  state: AgentState;
  cards: AgentCard[];
  actions: AgentAction[];
};
type Args = Record<string, unknown>;
type ToolResult = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : v === undefined || v === null ? "" : String(v));
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[^\d.]/g, "")) : NaN);

// ---------- helpers ----------
export function defaultOrigin(userId: string) {
  const last = listBookings(userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return last?.flight.from ?? "DEL";
}

const summary = (f: Flight) => ({
  id: f.id,
  airline: f.airlineName,
  flightNumber: f.flightNumber,
  depart: `${f.date} ${f.departTime}`,
  arrive: `${f.arriveTime}${f.dayOffset ? ` (+${f.dayOffset})` : ""}`,
  duration: formatDuration(f.durationMin),
  stops: f.stops ? `1 stop via ${f.via}` : "non-stop",
  pricePerPerson: f.price,
});

/** Accepts traveller ids, names ("Priya"), or "me"; defaults to the primary traveller. */
export function resolveTravellers(user: UserRow, wanted: unknown): { list: TravellerDTO[]; unknown: string[] } {
  const all = listTravellers(user.id).map(travellerDTO);
  const items = (Array.isArray(wanted) ? wanted : wanted ? [wanted] : []).map(str).filter(Boolean);
  if (!items.length) return { list: all.slice(0, 1), unknown: [] };
  const list: TravellerDTO[] = [];
  const unknown: string[] = [];
  for (const it of items) {
    const low = it.toLowerCase();
    const t =
      all.find((x) => x.id === it) ??
      (/^(me|myself|i|self|primary|user)$/.test(low) ? all.find((x) => x.isPrimary) ?? all[0] : undefined) ??
      all.find((x) => `${x.firstName} ${x.lastName}`.toLowerCase() === low) ??
      all.find((x) => x.firstName.toLowerCase() === low.split(" ")[0]);
    if (t && !list.some((x) => x.id === t.id)) list.push(t);
    else if (!t) unknown.push(it);
  }
  return { list: list.length ? list : all.slice(0, 1), unknown };
}

/** "1", "2nd", "cheapest" … → a flight id from the last shown options. */
function resolveFlightId(ctx: ToolCtx, raw: unknown): string | null {
  const v = str(raw);
  if (getFlightById(v)) return v;
  const shown = ctx.state.shownFlightIds ?? [];
  const ord = /^(\d)/.exec(v) ?? /\b(first|second|third)\b/i.exec(v);
  if (ord) {
    const n = { first: 1, second: 2, third: 3 }[ord[1].toLowerCase() as "first"] ?? Number(ord[1]);
    return shown[n - 1] ?? null;
  }
  const flights = shown.map((id) => getFlightById(id)).filter(Boolean) as Flight[];
  if (/cheap/i.test(v) && flights.length) return flights.reduce((a, b) => (b.price < a.price ? b : a)).id;
  if (/fast|quick/i.test(v) && flights.length) return flights.reduce((a, b) => (b.durationMin < a.durationMin ? b : a)).id;
  return null;
}

const BUCKETS: Record<string, [number, number]> = Object.fromEntries(Object.entries(TIME_BUCKETS).map(([k, b]) => [k, [b.from, b.to]]));

// ---------- tools ----------
function searchFlights(ctx: ToolCtx, a: Args): ToolResult {
  const fromRaw = str(a.from);
  const toRaw = str(a.to);
  const origin: Airport | undefined = fromRaw ? resolveCity(fromRaw) : getAirport(defaultOrigin(ctx.user.id));
  if (fromRaw && !origin) return { error: `Unknown departure city "${fromRaw}". SkyMate flies between 35 airports in India and abroad.` };
  if (!toRaw) return { error: "Destination missing: ask the user where they want to fly." };
  const dest = resolveCity(toRaw);
  if (!dest) return { error: `No airport found for "${toRaw}". Suggest real cities such as Goa, Mumbai, Bengaluru, Dubai or Singapore.` };
  if (origin!.code === dest.code) return { error: "Origin and destination are the same city." };

  const today = todayISO();
  let date = str(a.date);
  if (!isValidISODate(date)) date = parseDate(date)?.date ?? addDays(today, 1);
  if (date < today) date = today;
  const pax = Math.min(9, Math.max(1, Math.round(num(a.passengers)) || 1));
  const cabin: Cabin = CABINS.some((c) => c.value === a.cabin) ? (a.cabin as Cabin) : "economy";
  const maxPrice = num(a.maxPrice) > 0 ? Math.round(num(a.maxPrice)) : undefined;
  const timeOfDay = BUCKETS[str(a.timeOfDay).toLowerCase()] ? str(a.timeOfDay).toLowerCase() : undefined;
  const nonStopOnly = a.nonStopOnly === true || a.nonStopOnly === "true";

  const all = generateFlights({ from: origin!.code, to: dest.code, date, cabin }).filter((f) => bookingOpen(f));
  const filters = {
    maxPrice: (f: Flight) => !maxPrice || f.price <= maxPrice,
    timeOfDay: (f: Flight) => !timeOfDay || (f.departMin >= BUCKETS[timeOfDay][0] && f.departMin < BUCKETS[timeOfDay][1]),
    nonStop: (f: Flight) => !nonStopOnly || f.stops === 0,
  };
  let matched = all.filter((f) => filters.maxPrice(f) && filters.timeOfDay(f) && filters.nonStop(f));
  const relaxed: string[] = [];
  if (!matched.length && all.length) {
    // relax the budget first, then time, then stops, and say so
    for (const drop of ["maxPrice", "timeOfDay", "nonStop"] as const) {
      relaxed.push(drop);
      matched = all.filter((f) => (["maxPrice", "timeOfDay", "nonStop"] as const).filter((k) => !relaxed.includes(k)).every((k) => filters[k](f)));
      if (matched.length) break;
    }
  }
  const searchUrl = buildSearchUrl({ from: origin!.code, to: dest.code, date, pax, cabin }, { maxPrice, time: timeOfDay, stops: nonStopOnly ? "0" : undefined, ai: "1" });
  if (!matched.length) {
    ctx.state.shownFlightIds = [];
    return { route: `${origin!.code}→${dest.code}`, date, totalMatches: 0, note: "No flights left on this date. Suggest another date." };
  }

  // top 3: cheapest, fastest, best (deduped), then fill with the next cheapest
  const badges = computeBadges(matched);
  const pick = (b: string) => matched.find((f) => badges[f.id]?.includes(b as never));
  const top: Flight[] = [];
  for (const f of [pick("cheapest"), pick("fastest"), pick("best"), ...[...matched].sort((x, y) => x.price - y.price)]) {
    if (f && !top.some((t) => t.id === f.id)) top.push(f);
    if (top.length === 3) break;
  }

  ctx.state.lastSearch = { from: origin!.code, to: dest.code, date, pax, cabin, maxPrice, timeOfDay, nonStopOnly };
  ctx.state.shownFlightIds = top.map((f) => f.id);
  ctx.state.pending = undefined;
  const relaxNote = relaxed.length
    ? `Nothing matched ${relaxed.map((r) => (r === "maxPrice" ? `under ${inr(maxPrice!)}` : r === "timeOfDay" ? `in the ${timeOfDay}` : "non-stop")).join(" or ")}, so these are the closest options.`
    : undefined;
  ctx.cards.push({
    type: "flights",
    title: `${origin!.city} → ${dest.city}`,
    subtitle: `${new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} · ${pax} ${pax === 1 ? "adult" : "adults"}${maxPrice && !relaxed.includes("maxPrice") ? ` · under ${inr(maxPrice)}` : ""}${timeOfDay && !relaxed.includes("timeOfDay") ? ` · ${timeOfDay}` : ""}`,
    pax,
    searchUrl,
    totalMatches: matched.length,
    options: top.map((f) => ({ flight: f, badges: badges[f.id] ?? [] })),
  });
  return {
    route: `${origin!.city} (${origin!.code}) → ${dest.city} (${dest.code})`,
    date,
    passengers: pax,
    totalMatches: matched.length,
    relaxed: relaxNote,
    options: top.map((f, i) => ({ n: i + 1, tags: badges[f.id] ?? [], ...summary(f) })),
  };
}

function getSavedTravellers(ctx: ToolCtx): ToolResult {
  return {
    travellers: listTravellers(ctx.user.id).map(travellerDTO).map((t, i) => ({
      n: i + 1,
      id: t.id,
      name: `${t.firstName} ${t.lastName}`,
      isAccountHolder: t.isPrimary,
      hasPassport: !!t.passport,
    })),
  };
}

function startBooking(ctx: ToolCtx, a: Args): ToolResult {
  const id = resolveFlightId(ctx, a.flightId) ?? ctx.state.draft?.flightId;
  const flight = id ? getFlightById(id) : null;
  if (!flight) return { error: "Unknown flight. Search first, then pick one of the shown options." };
  if (!bookingOpen(flight)) return { error: "Booking has closed for this flight." };
  const { list, unknown } = resolveTravellers(ctx.user, a.travellerIds);
  const intl = isInternational(flight);
  const url = `/book/${flight.id}?pax=${list.length}`;
  if (list.length === 1) {
    ctx.actions.push({ type: "navigate", url: `${url}&autofill=${list[0].id}` });
  } else {
    ctx.actions.push({ type: "navigate", url });
    list.forEach((t, i) =>
      ctx.actions.push({
        type: "fillBookingForm",
        travellerIndex: i,
        travellerId: t.id,
        fields: travellerFields(t, { includePassport: intl }),
        contact: i === 0 ? { email: t.email, phone: t.phone } : undefined,
      })
    );
  }
  ctx.state.draft = { flightId: flight.id, travellerIds: list.map((t) => t.id) };
  return {
    ok: true,
    flight: summary(flight),
    fillingFor: list.map((t) => `${t.firstName} ${t.lastName}`),
    unknownTravellers: unknown.length ? unknown : undefined,
    passportsMissing: intl ? list.filter((t) => !t.passport).map((t) => t.firstName) : undefined,
    next: "Now call prepare_payment so the user can confirm.",
  };
}

function preparePayment(ctx: ToolCtx, a: Args): ToolResult {
  const id = resolveFlightId(ctx, a.flightId) ?? ctx.state.draft?.flightId;
  const flight = id ? getFlightById(id) : null;
  if (!flight) return { error: "No flight selected yet." };
  if (!bookingOpen(flight)) return { error: "Booking has closed for this flight." };
  const ids = Array.isArray(a.travellerIds) && a.travellerIds.length ? a.travellerIds : ctx.state.draft?.travellerIds;
  const { list } = resolveTravellers(ctx.user, ids);
  const seats = Array.isArray(a.seats) ? a.seats.map(str).filter(Boolean).slice(0, list.length) : [];
  // server-side price, never from the model
  const fare = fareBreakdown(flight.price, list.length);
  const cashback = cashbackFor(fare.total);
  const balance = (getDb().prepare("SELECT wallet_balance FROM users WHERE id = ?").get(ctx.user.id) as { wallet_balance: number }).wallet_balance;
  ctx.state.draft = { flightId: flight.id, travellerIds: list.map((t) => t.id) };
  ctx.cards.push({
    type: "confirm_payment",
    flight,
    travellers: list.map((t) => ({ id: t.id, name: `${t.firstName} ${t.lastName}` })),
    seats,
    fare,
    cashback,
    balance,
    bookUrl: `/book/${flight.id}?pax=${list.length}`,
  });
  return {
    total: fare.total,
    walletBalance: balance,
    shortfall: Math.max(0, fare.total - balance),
    cashback,
    note: "Nothing is charged yet. The user taps Confirm & Pay on the card.",
  };
}

function getWallet(ctx: ToolCtx): ToolResult {
  const w = walletSummary(ctx.user.id);
  const last5 = w.transactions.slice(0, 5);
  ctx.cards.push({
    type: "wallet",
    balance: w.balance,
    cashbackNet: w.totals.cashbackNet,
    transactions: last5.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      createdAt: t.createdAt,
      method: t.method,
      pnr: t.booking?.pnr ?? null,
      route: t.booking ? `${t.booking.from}→${t.booking.to}` : null,
    })),
  });
  return { balance: w.balance, cashbackEarned: w.totals.cashbackNet, lastTransactions: last5.map((t) => `${t.type} ${t.amount}${t.booking ? ` PNR ${t.booking.pnr}` : ""}`) };
}

function listBookingsTool(ctx: ToolCtx): ToolResult {
  const all = listBookings(ctx.user.id);
  const rank = { UPCOMING: 0, COMPLETED: 1, CANCELLED: 2 } as const;
  const sorted = all.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === "UPCOMING" ? a.departsAt.localeCompare(b.departsAt) : b.departsAt.localeCompare(a.departsAt))).slice(0, 5);
  ctx.cards.push({
    type: "trips",
    trips: sorted.map((b) => ({
      pnr: b.pnr,
      status: b.status,
      from: b.flight.from,
      to: b.flight.to,
      date: b.flight.date,
      departTime: b.flight.departTime,
      flightNumber: b.flight.flightNumber,
      airline: b.flight.airline,
      amount: b.amount,
      pax: b.passengers.length,
    })),
  });
  return { bookings: sorted.map((b) => ({ pnr: b.pnr, status: b.status, route: `${b.flight.from}→${b.flight.to}`, date: b.flight.date, time: b.flight.departTime })) };
}

/** "last"/"it"/"" → the booking we just talked about, else the most recent upcoming one. */
function resolvePnr(ctx: ToolCtx, raw: unknown, opts: { preferUpcoming: boolean; byCreated?: boolean }) {
  const v = str(raw).toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(v) && !FLIGHT_NO_RE.test(v)) return v;
  if (/^[A-Z0-9]{6}$/.test(v) && getBookingByPnr(ctx.user.id, v)) return v;
  if (ctx.state.lastPnr) {
    const b = getBookingByPnr(ctx.user.id, ctx.state.lastPnr);
    if (b && (!opts.preferUpcoming || b.status === "UPCOMING")) return b.pnr;
  }
  const upcoming = listBookings(ctx.user.id).filter((b) => b.status === "UPCOMING");
  if (!upcoming.length) return null;
  return (opts.byCreated ? upcoming.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : upcoming.sort((a, b) => a.departsAt.localeCompare(b.departsAt)))[0].pnr;
}

function prepareCancel(ctx: ToolCtx, a: Args): ToolResult {
  const pnr = resolvePnr(ctx, a.pnr, { preferUpcoming: true, byCreated: true });
  if (!pnr) return { error: "No upcoming booking to cancel." };
  const b = getBookingByPnr(ctx.user.id, pnr);
  if (!b) return { error: `No booking with PNR ${pnr} on this account.` };
  if (!b.canCancel) return { error: `PNR ${pnr} is ${b.status.toLowerCase()} and can't be cancelled.` };
  const cashbackReversal = b.transactions.reduce((s, t) => s + (t.type === "CASHBACK" ? t.amount : t.type === "CASHBACK_REVERSAL" ? -t.amount : 0), 0);
  ctx.state.lastPnr = pnr;
  ctx.cards.push({ type: "confirm_cancel", pnr, flight: b.flight, refund: b.amount, cashbackReversal: Math.max(0, cashbackReversal) });
  return { pnr, route: `${b.flight.from}→${b.flight.to}`, refund: b.amount, cashbackReversal, note: "Nothing is cancelled yet. The user confirms on the card." };
}

function trackFlight(ctx: ToolCtx, a: Args): ToolResult {
  const q = str(a.query).toUpperCase();
  const now = Date.now();
  let flight: Flight | null = null;
  let pnr: string | null = null;
  let cancelled = false;
  const m = FLIGHT_NO_RE.exec(q);
  const asPnr = /^[A-Z0-9]{6}$/.test(q) ? getBookingByPnr(ctx.user.id, q) : null;
  if (asPnr) {
    flight = asPnr.flight;
    pnr = asPnr.pnr;
    cancelled = asPnr.status === "CANCELLED";
  } else if (m) {
    const routes: Array<[string, string]> = [...listBookings(ctx.user.id).map((b) => [b.flight.from, b.flight.to] as [string, string]), ...TRACKING_ROUTES];
    flight = findFlightByNumberNear(`${m[1]} ${m[2]}`, routes, now);
    if (!flight) return { error: `Couldn't find flight ${q} around today.` };
  } else {
    const p = resolvePnr(ctx, "", { preferUpcoming: true });
    const b = p ? getBookingByPnr(ctx.user.id, p) : null;
    if (!b) return { error: "No upcoming booking to track. Ask for a PNR or flight number." };
    flight = b.flight;
    pnr = b.pnr;
    cancelled = b.status === "CANCELLED";
  }
  if (pnr) ctx.state.lastPnr = pnr;
  const s = getFlightStatus(flight, now);
  ctx.cards.push({
    type: "tracking",
    flight,
    pnr,
    cancelled,
    url: pnr ? `/track?pnr=${pnr}` : `/track?flight=${encodeURIComponent(flight.flightNumber)}&date=${flight.date}`,
  });
  return {
    flight: `${flight.flightNumber} ${flight.from}→${flight.to}`,
    pnr,
    status: cancelled ? "Cancelled" : s.label,
    detail: cancelled ? "Booking cancelled" : s.detail,
    delayMinutes: s.delayMin,
    progressPercent: Math.round(s.progress * 100),
    eta: new Date(s.estimatedArrival).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
  };
}

// ---------- registry ----------
export const TOOLS: Record<string, (ctx: ToolCtx, a: Args) => ToolResult> = {
  search_flights: searchFlights,
  get_saved_travellers: (ctx) => getSavedTravellers(ctx),
  start_booking: startBooking,
  prepare_payment: preparePayment,
  get_wallet: (ctx) => getWallet(ctx),
  list_bookings: (ctx) => listBookingsTool(ctx),
  prepare_cancel: prepareCancel,
  track_flight: trackFlight,
};

export function runTool(name: string, args: Args, ctx: ToolCtx): ToolResult {
  const fn = TOOLS[name];
  if (!fn) return { error: `Unknown tool ${name}` };
  try {
    return fn(ctx, args ?? {});
  } catch (e) {
    console.error(`[agent] tool ${name} failed`, e);
    return { error: "That didn't work. Please try again." };
  }
}

/** JSON-schema declarations for Gemini function calling. */
export const TOOL_DECLARATIONS = [
  {
    name: "search_flights",
    description: "Search flights. Shows the top 3 options (cheapest, fastest, best) as cards. Cities may be names or IATA codes.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "Origin city or IATA code. Omit to use the user's default origin." },
        to: { type: "string", description: "Destination city or IATA code" },
        date: { type: "string", description: "Departure date YYYY-MM-DD (resolve words like 'Friday' using today's date)" },
        passengers: { type: "integer", minimum: 1, maximum: 9 },
        cabin: { type: "string", enum: ["economy", "premium", "business", "first"] },
        maxPrice: { type: "integer", description: "Max price per person in INR" },
        timeOfDay: { type: "string", enum: ["early", "morning", "afternoon", "evening", "night"] },
        nonStopOnly: { type: "boolean" },
      },
      required: ["to"],
    },
  },
  { name: "get_saved_travellers", description: "List the user's saved travellers (traveller #1 is the user themself).", parametersJsonSchema: { type: "object", properties: {} } },
  {
    name: "start_booking",
    description: "Open the booking page for a flight and auto-fill passenger details from saved travellers. Always follow with prepare_payment.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        flightId: { type: "string", description: "Flight id from search results (or '1', '2', '3' for the shown options)" },
        travellerIds: { type: "array", items: { type: "string" }, description: "Saved traveller ids or first names; 'me' = the user. Default: the user." },
      },
      required: ["flightId"],
    },
  },
  {
    name: "prepare_payment",
    description: "Show a payment confirmation card (total, wallet balance before/after, cashback). Never charges; the user taps Confirm & Pay.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        flightId: { type: "string" },
        travellerIds: { type: "array", items: { type: "string" } },
        seats: { type: "array", items: { type: "string" } },
      },
    },
  },
  { name: "get_wallet", description: "Wallet balance, cashback and the last 5 transactions.", parametersJsonSchema: { type: "object", properties: {} } },
  { name: "list_bookings", description: "The user's bookings (upcoming first).", parametersJsonSchema: { type: "object", properties: {} } },
  {
    name: "prepare_cancel",
    description: "Show a cancellation confirmation card (refund + cashback reversal). Only cancels when the user confirms on the card.",
    parametersJsonSchema: { type: "object", properties: { pnr: { type: "string", description: "PNR, or 'last' for the most recent upcoming booking" } } },
  },
  {
    name: "track_flight",
    description: "Live status of a booking (PNR) or flight number. Empty query = the user's next upcoming flight.",
    parametersJsonSchema: { type: "object", properties: { query: { type: "string", description: "PNR, flight number like '6E 2134', or empty" } } },
  },
];
