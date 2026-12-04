/**
 * Deterministic flight generator.
 * The same route + date + cabin always produces the same flights, so a
 * flight id like "DEL-BOM-20261211-E-3" can be decoded back into the exact
 * flight later (booking, agent, tracking) without storing anything.
 */
import { AIRLINES, type Airline } from "./data/airlines";
import { getAirport, haversineKm, isDomestic, type Airport } from "./data/airports";
import { addDays, isValidISODate, minutesToHHMM, type Cabin } from "./format";

export type Flight = {
  id: string;
  airline: string; // airline code
  airlineName: string;
  flightNumber: string; // "6E 2134"
  from: string;
  to: string;
  date: string; // YYYY-MM-DD departure date
  departMin: number; // minutes after midnight on `date`
  arriveMin: number; // minutes after midnight on `date` (may exceed 1440)
  departTime: string; // "06:15"
  arriveTime: string; // "08:40"
  dayOffset: number; // +1 if it lands next day
  durationMin: number;
  stops: number;
  via: string | null;
  layoverMin: number;
  distanceKm: number;
  cabin: Cabin;
  price: number; // per passenger, INR
  seatsLeft: number;
  aircraft: string;
  baggageKg: number;
  refundable: boolean;
};

export type SearchParams = {
  from: string;
  to: string;
  date: string;
  cabin?: Cabin;
};

const CABIN_CODE: Record<Cabin, string> = { economy: "E", premium: "P", business: "B", first: "F" };
const CODE_CABIN: Record<string, Cabin> = { E: "economy", P: "premium", B: "business", F: "first" };
const CABIN_MULT: Record<Cabin, number> = { economy: 1, premium: 1.65, business: 3.1, first: 4.8 };

// ---------- seeded PRNG ----------
export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const pick = <T,>(rng: Rng, arr: T[]) => arr[Math.floor(rng() * arr.length)];
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);
const intBetween = (rng: Rng, min: number, max: number) => Math.floor(between(rng, min, max + 1));

// ---------- route helpers ----------
const DOMESTIC_HUBS = ["DEL", "BOM", "BLR", "HYD", "MAA", "CCU"];
const AIRLINE_HUBS: Record<string, string[]> = {
  EK: ["DXB"],
  QR: ["DOH"],
  SQ: ["SIN"],
};

function flightMinutes(km: number) {
  return Math.round((km / 750) * 60 + 30);
}

/** Departure-time price factor: early mornings & late nights are cheaper. */
function timeOfDayFactor(departMin: number) {
  const h = departMin / 60;
  if (h < 6) return 0.86;
  if (h < 10) return 1.12; // business-hour morning peak
  if (h < 17) return 0.97;
  if (h < 21) return 1.08; // evening peak
  return 0.9;
}

function eligibleAirlines(from: Airport, to: Airport): Airline[] {
  const domestic = isDomestic(from) && isDomestic(to);
  if (domestic) return AIRLINES.filter((a) => a.domestic);
  const direct = haversineKm(from, to);
  // Hub carriers (EK/QR/SQ) only when connecting via their hub is not a big detour
  const intl = AIRLINES.filter((a) => {
    if (!a.international) return false;
    const hubs = AIRLINE_HUBS[a.code];
    if (!hubs) return true;
    return hubs.some((h) => {
      if (h === from.code || h === to.code) return true;
      const hub = getAirport(h)!;
      return haversineKm(from, hub) + haversineKm(hub, to) < direct * 1.35 + 300;
    });
  });
  const far = direct > 5000;
  // Low-cost carriers do not fly long-haul
  return far ? intl.filter((a) => !["6E", "IX"].includes(a.code)) : intl;
}

function chooseVia(rng: Rng, airline: Airline, from: Airport, to: Airport): string | null {
  const hubs =
    AIRLINE_HUBS[airline.code] ??
    (isDomestic(from) && isDomestic(to) ? DOMESTIC_HUBS : ["DEL", "BOM", "DXB", "DOH", "SIN"]);
  const options = hubs.filter((h) => h !== from.code && h !== to.code);
  if (!options.length) return null;
  // prefer hubs that do not add a huge detour
  const direct = haversineKm(from, to);
  const sensible = options.filter((h) => {
    const hub = getAirport(h)!;
    return haversineKm(from, hub) + haversineKm(hub, to) < direct * 1.6 + 400;
  });
  return pick(rng, sensible.length ? sensible : options);
}

export function makeFlightId(from: string, to: string, date: string, cabin: Cabin, index: number) {
  return `${from}-${to}-${date.replaceAll("-", "")}-${CABIN_CODE[cabin]}-${index}`;
}

export function parseFlightId(id: string) {
  const m = /^([A-Z]{3})-([A-Z]{3})-(\d{4})(\d{2})(\d{2})-([EPBF])-(\d+)$/.exec(id);
  if (!m) return null;
  return {
    from: m[1],
    to: m[2],
    date: `${m[3]}-${m[4]}-${m[5]}`,
    cabin: CODE_CABIN[m[6]],
    index: Number(m[7]),
  };
}

// ---------- generator ----------
export function generateFlights({ from, to, date, cabin = "economy" }: SearchParams): Flight[] {
  const origin = getAirport(from);
  const dest = getAirport(to);
  if (!origin || !dest || origin.code === dest.code || !isValidISODate(date)) return [];

  // The schedule (times, airlines, stops) depends on route+date only, so that
  // switching cabin changes prices but keeps the same flights.
  const rng = mulberry32(hashString(`${origin.code}|${dest.code}|${date}`));
  const directKm = haversineKm(origin, dest);
  const airlines = eligibleAirlines(origin, dest);
  const count = intBetween(rng, 8, 15);
  const longHaul = directKm > 5000;
  const flights: Flight[] = [];
  const usedNumbers = new Set<string>();

  for (let i = 0; i < count; i++) {
    const airline = pick(rng, airlines);
    // Foreign carriers always connect through their hub unless the route touches it
    const hubOnly = AIRLINE_HUBS[airline.code];
    const touchesHub = hubOnly?.some((h) => h === origin.code || h === dest.code);
    const nonstopChance = longHaul ? 0.35 : directKm < 700 ? 0.92 : 0.72;
    let stops = hubOnly && !touchesHub ? 1 : rng() < nonstopChance ? 0 : 1;
    const via = stops ? chooseVia(rng, airline, origin, dest) : null;
    if (stops && !via) stops = 0;

    let distanceKm = directKm;
    // ±10 min per flight for aircraft type / routing / winds
    const jitter = intBetween(rng, -2, 2) * 5;
    let durationMin = flightMinutes(directKm) + jitter;
    let layoverMin = 0;
    if (stops && via) {
      const hub = getAirport(via)!;
      const leg1 = haversineKm(origin, hub);
      const leg2 = haversineKm(hub, dest);
      distanceKm = leg1 + leg2;
      layoverMin = intBetween(rng, 9, 30) * 5; // 45 min – 2h30
      durationMin = flightMinutes(leg1) + flightMinutes(leg2) + layoverMin + jitter;
    }

    // departure between 05:00 and 23:30, 5-minute slots
    const departMin = intBetween(rng, 60, 282) * 5;
    const arriveMin = departMin + durationMin;

    const variance = between(rng, 0.85, 1.25);
    const stopDiscount = stops ? 0.86 : 1;
    const domestic = isDomestic(origin) && isDomestic(dest);
    const base = 1200 + distanceKm * (domestic ? 3.0 : 4.0);
    const economyPrice = base * airline.factor * timeOfDayFactor(departMin) * variance * stopDiscount;
    const price = Math.max(1499, Math.round((economyPrice * CABIN_MULT[cabin]) / 10) * 10 - 1);

    let number: string;
    do {
      number = `${airline.code} ${intBetween(rng, 101, 9899)}`;
    } while (usedNumbers.has(number));
    usedNumbers.add(number);

    const seatsRoll = rng();
    const seatsLeft = seatsRoll < 0.25 ? intBetween(rng, 1, 6) : intBetween(rng, 7, 48);

    flights.push({
      id: makeFlightId(origin.code, dest.code, date, cabin, i),
      airline: airline.code,
      airlineName: airline.name,
      flightNumber: number,
      from: origin.code,
      to: dest.code,
      date,
      departMin,
      arriveMin,
      departTime: minutesToHHMM(departMin),
      arriveTime: minutesToHHMM(arriveMin),
      dayOffset: Math.floor(arriveMin / 1440),
      durationMin,
      stops,
      via,
      layoverMin,
      distanceKm: Math.round(distanceKm),
      cabin,
      price,
      seatsLeft,
      aircraft: pick(rng, airline.aircraft),
      baggageKg: airline.baggageKg + (cabin === "economy" ? 0 : 10),
      refundable: rng() < 0.4 || cabin !== "economy",
    });
  }

  return flights.sort((a, b) => a.departMin - b.departMin);
}

export function getFlightById(id: string): Flight | null {
  const p = parseFlightId(id);
  if (!p) return null;
  return generateFlights(p).find((f) => f.id === id) ?? null;
}

/** Find a flight by its number on a given date (used by tracking). */
export function findFlightByNumber(flightNumber: string, date: string, routes: Array<[string, string]>) {
  const norm = flightNumber.replace(/\s+/g, "").toUpperCase();
  for (const [from, to] of routes) {
    const f = generateFlights({ from, to, date }).find((x) => x.flightNumber.replace(/\s+/g, "") === norm);
    if (f) return f;
  }
  return null;
}

export type FlightBadge = "cheapest" | "fastest" | "best";

/** Cheapest / fastest / best (balanced price + duration) flight ids. */
export function computeBadges(flights: Flight[]): Record<string, FlightBadge[]> {
  const out: Record<string, FlightBadge[]> = {};
  if (!flights.length) return out;
  const add = (id: string, b: FlightBadge) => (out[id] ??= []).push(b);
  const cheapest = flights.reduce((a, b) => (b.price < a.price ? b : a));
  const fastest = flights.reduce((a, b) => (b.durationMin < a.durationMin ? b : a));
  const minP = cheapest.price;
  const maxP = Math.max(...flights.map((f) => f.price));
  const minD = fastest.durationMin;
  const maxD = Math.max(...flights.map((f) => f.durationMin));
  const score = (f: Flight) =>
    0.6 * ((f.price - minP) / (maxP - minP || 1)) + 0.4 * ((f.durationMin - minD) / (maxD - minD || 1));
  const best = flights.reduce((a, b) => (score(b) < score(a) ? b : a));
  add(cheapest.id, "cheapest");
  add(fastest.id, "fastest");
  add(best.id, "best");
  return out;
}

/** Cheapest fare for each of the days around `date` (for the date strip). */
export function priceCalendar(from: string, to: string, date: string, cabin: Cabin, span = 3) {
  const days: { date: string; minPrice: number | null }[] = [];
  for (let d = -span; d <= span; d++) {
    const day = addDays(date, d);
    const fl = generateFlights({ from, to, date: day, cabin });
    days.push({ date: day, minPrice: fl.length ? Math.min(...fl.map((f) => f.price)) : null });
  }
  return days;
}
