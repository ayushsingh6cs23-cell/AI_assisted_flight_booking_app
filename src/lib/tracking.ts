/**
 * Flight tracking: ONE shared, pure module (works on server and client).
 * Everything about where a flight is and what state it's in comes from
 * here: the /track page, the trips widget and (Phase 5) the AI agent's
 * track_flight tool.
 *
 *   getFlightStatus(flight, nowMs)        → phase, progress, position, heading, altitude, speed, ETA, delay…
 *   demoNow(flight, startedAtMs, realNow) → virtual clock for "Simulate live flight" (starts at 30%, 60× speed)
 *   routePath(flight)                     → great-circle polyline (≈100 points per leg)
 *   findLiveFlights(nowMs) / findFlightByNumberNear(number, routes, nowMs)
 *
 * Flight times are treated as local (IST) wall-clock times.
 */
import { generateFlights, hashString, type Flight } from "./flights";
import { getAirport, haversineKm } from "./data/airports";
import { addDays, toISODate } from "./format";

export type LatLng = [number, number];

export type FlightPhase = "SCHEDULED" | "CHECKIN_OPEN" | "BOARDING" | "DEPARTED" | "IN_AIR" | "LAYOVER" | "LANDED";

export const PHASE_LABEL: Record<FlightPhase, string> = {
  SCHEDULED: "Scheduled",
  CHECKIN_OPEN: "Check-in open",
  BOARDING: "Boarding",
  DEPARTED: "Departed",
  IN_AIR: "In air",
  LAYOVER: "Layover",
  LANDED: "Landed",
};

const MIN = 60_000;
const CHECKIN_MIN = 180;
const BOARDING_MIN = 45;
const DEPARTED_WINDOW_MIN = 8; // "Departed" for the first minutes after take-off

// ---------- schedule ----------
/** Scheduled departure as a local Date. */
export function departureDate(f: Pick<Flight, "date" | "departMin">) {
  const [y, m, d] = f.date.split("-").map(Number);
  return new Date(y, m - 1, d, Math.floor(f.departMin / 60), f.departMin % 60);
}
export function arrivalDate(f: Pick<Flight, "date" | "departMin" | "durationMin">) {
  return new Date(departureDate(f).getTime() + f.durationMin * MIN);
}

/** Deterministic small delay: ~35% of flights run 5–25 min late. */
export function delayFor(f: Pick<Flight, "flightNumber" | "date">) {
  const h = hashString(`delay|${f.flightNumber}|${f.date}`);
  return h % 100 < 35 ? ((h >>> 7) % 5) * 5 + 5 : 0;
}

// ---------- geometry ----------
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Points along the great circle from a to b (inclusive), by spherical interpolation. */
export function greatCircle(a: { lat: number; lng: number }, b: { lat: number; lng: number }, n = 100): LatLng[] {
  const φ1 = rad(a.lat), λ1 = rad(a.lng), φ2 = rad(b.lat), λ2 = rad(b.lng);
  const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
  if (d === 0) return [[a.lat, a.lng]];
  const pts: LatLng[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);
    pts.push([deg(Math.atan2(z, Math.sqrt(x * x + y * y))), deg(Math.atan2(y, x))]);
  }
  return pts;
}

/** Initial compass bearing (0 = north, clockwise) from p to q. */
export function bearing(p: LatLng, q: LatLng) {
  const φ1 = rad(p[0]), φ2 = rad(q[0]), Δλ = rad(q[1] - p[1]);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export type RoutePath = {
  points: LatLng[];
  cumKm: number[]; // cumulative distance at each point
  totalKm: number;
  legs: Array<{ from: string; to: string; km: number }>;
};

const pathCache = new Map<string, RoutePath>();

/** Great-circle polyline for the flight (via the hub for 1-stop flights). */
export function routePath(f: Pick<Flight, "from" | "to" | "via">, perLeg = 100): RoutePath {
  const key = `${f.from}-${f.via ?? ""}-${f.to}-${perLeg}`;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const stops = [f.from, ...(f.via ? [f.via] : []), f.to].map((c) => getAirport(c)!);
  const points: LatLng[] = [];
  const legs: RoutePath["legs"] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const seg = greatCircle(stops[i], stops[i + 1], perLeg);
    points.push(...(i === 0 ? seg : seg.slice(1)));
    legs.push({ from: stops[i].code, to: stops[i + 1].code, km: haversineKm(stops[i], stops[i + 1]) });
  }
  const cumKm = [0];
  for (let i = 1; i < points.length; i++) {
    cumKm.push(cumKm[i - 1] + haversineKm({ lat: points[i - 1][0], lng: points[i - 1][1] }, { lat: points[i][0], lng: points[i][1] }));
  }
  const out = { points, cumKm, totalKm: cumKm[cumKm.length - 1], legs };
  pathCache.set(key, out);
  return out;
}

/** Position, heading and index along the path after `km` kilometres. */
export function pointAt(path: RoutePath, km: number) {
  const { points, cumKm } = path;
  if (km <= 0) return { position: points[0], heading: bearing(points[0], points[Math.min(1, points.length - 1)]), index: 0 };
  if (km >= path.totalKm) {
    const n = points.length - 1;
    return { position: points[n], heading: bearing(points[Math.max(0, n - 1)], points[n]), index: n };
  }
  let i = 0;
  while (i < cumKm.length - 2 && cumKm[i + 1] < km) i++;
  const t = (km - cumKm[i]) / (cumKm[i + 1] - cumKm[i] || 1);
  const a = points[i], b = points[i + 1];
  return { position: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as LatLng, heading: bearing(a, b), index: i };
}

/** Minutes airborne on each leg and the layover (1-stop flights). */
export function legTimes(f: Pick<Flight, "from" | "to" | "via" | "durationMin" | "layoverMin">) {
  const path = routePath(f);
  const layover = f.via ? f.layoverMin : 0;
  const air = Math.max(1, f.durationMin - layover);
  const legKm = path.legs.map((l) => l.km);
  const totalLegKm = legKm.reduce((a, b) => a + b, 0) || 1;
  const t1 = f.via ? (air * legKm[0]) / totalLegKm : air;
  return { air, t1, t2: air - t1, layover, legKm, totalLegKm };
}

// ---------- status ----------
export type FlightStatus = {
  phase: FlightPhase;
  label: string;
  detail: string; // e.g. "Departs in 2h 10m", "Descending", "Layover in DXB"
  airborne: boolean;
  delayMin: number;
  scheduledDeparture: number; // epoch ms
  estimatedDeparture: number;
  scheduledArrival: number;
  estimatedArrival: number;
  minutesToDeparture: number; // negative once departed
  minutesToArrival: number; // negative once landed
  progress: number; // 0..1 by distance
  position: LatLng;
  pathIndex: number; // index into routePath(flight).points just behind the plane
  heading: number; // degrees from north
  altitudeFt: number;
  speedKmh: number;
  distanceKm: { covered: number; remaining: number; total: number };
};

/** 95 → "1h 35m", 3000 → "2d 2h", 25 → "25m" */
export function formatDuration(min: number) {
  const m = Math.max(0, Math.round(min));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${mm.toString().padStart(2, "0")}m`;
  return `${mm}m`;
}

/** Altitude/speed profile within one leg (minutes into the leg, leg length). */
function legProfile(t: number, T: number, seed: number) {
  const cruiseAlt = Math.min(31000 + (seed % 5) * 2000, Math.max(18000, T * 550));
  const cruiseSpd = 820 + (seed % 60);
  const climb = Math.min(20, T * 0.3);
  const descent = Math.min(25, T * 0.35);
  let k: number;
  let phaseNote: "climb" | "cruise" | "descent";
  if (t < climb) {
    k = t / climb;
    phaseNote = "climb";
  } else if (t > T - descent) {
    k = Math.max(0, (T - t) / descent);
    phaseNote = "descent";
  } else {
    k = 1;
    phaseNote = "cruise";
  }
  return {
    altitudeFt: Math.round((cruiseAlt * k) / 100) * 100,
    speedKmh: Math.round(phaseNote === "cruise" ? cruiseSpd : 260 + (cruiseSpd - 260) * k),
    phaseNote,
  };
}

/**
 * Where is this flight at `nowMs`? Pure and deterministic.
 * `opts.delayMin` overrides the deterministic delay.
 */
export function getFlightStatus(f: Flight, nowMs: number, opts: { delayMin?: number } = {}): FlightStatus {
  const delayMin = opts.delayMin ?? delayFor(f);
  const schedDep = departureDate(f).getTime();
  const estDep = schedDep + delayMin * MIN;
  const estArr = estDep + f.durationMin * MIN;
  const path = routePath(f);
  const e = (nowMs - estDep) / MIN; // minutes since (estimated) departure
  const seed = hashString(f.flightNumber);

  // time split between legs (layover only on 1-stop flights)
  const { t1, t2, layover, legKm, totalLegKm } = legTimes(f);

  let phase: FlightPhase;
  let km = 0;
  let altitudeFt = 0;
  let speedKmh = 0;
  let detail = "";

  if (e < 0) {
    const toGo = -e;
    phase = toGo > CHECKIN_MIN ? "SCHEDULED" : toGo > BOARDING_MIN ? "CHECKIN_OPEN" : "BOARDING";
    detail = phase === "BOARDING" ? `Gate closes in ${formatDuration(toGo - 15 > 0 ? toGo - 15 : 0)}` : `Departs in ${formatDuration(toGo)}`;
  } else if (e >= f.durationMin) {
    phase = "LANDED";
    km = path.totalKm;
    detail = `Landed ${formatDuration(e - f.durationMin)} ago`;
  } else if (f.via && e >= t1 && e < t1 + layover) {
    phase = "LAYOVER";
    km = legKm[0] * (path.totalKm / totalLegKm);
    detail = `Layover in ${f.via} · departs in ${formatDuration(t1 + layover - e)}`;
  } else {
    // airborne on leg 1 or leg 2
    const onLeg2 = !!f.via && e >= t1 + layover;
    const tLeg = onLeg2 ? e - t1 - layover : e;
    const TLeg = onLeg2 ? t2 : t1;
    const scale = path.totalKm / totalLegKm;
    km = (onLeg2 ? legKm[0] + (tLeg / TLeg) * legKm[1] : (tLeg / TLeg) * legKm[0]) * scale;
    const prof = legProfile(tLeg, TLeg, seed);
    altitudeFt = prof.altitudeFt;
    speedKmh = prof.speedKmh;
    phase = tLeg < DEPARTED_WINDOW_MIN ? "DEPARTED" : "IN_AIR";
    detail =
      prof.phaseNote === "climb" ? "Climbing" : prof.phaseNote === "descent" ? `Descending into ${onLeg2 || !f.via ? f.to : f.via}` : `Cruising · lands in ${formatDuration(estArr / MIN - nowMs / MIN)}`;
  }

  const pt = pointAt(path, km);
  const airborne = phase === "DEPARTED" || phase === "IN_AIR";
  return {
    phase,
    label: PHASE_LABEL[phase],
    detail,
    airborne,
    delayMin,
    scheduledDeparture: schedDep,
    estimatedDeparture: estDep,
    scheduledArrival: schedDep + f.durationMin * MIN,
    estimatedArrival: estArr,
    minutesToDeparture: Math.round(-e),
    minutesToArrival: Math.round((estArr - nowMs) / MIN),
    progress: Math.min(1, Math.max(0, km / (path.totalKm || 1))),
    position: pt.position,
    pathIndex: pt.index,
    heading: pt.heading,
    altitudeFt,
    speedKmh,
    distanceKm: { covered: Math.round(km), remaining: Math.round(path.totalKm - km), total: Math.round(path.totalKm) },
  };
}

/**
 * Virtual clock for the presentation "Simulate live flight" mode: the flight
 * behaves as if it took off with `startProgress` of the trip done, then runs
 * at `speed`× real time.
 */
export function demoNow(f: Flight, startedAtMs: number, realNowMs: number, opts: { speed?: number; startProgress?: number; delayMin?: number } = {}) {
  const speed = opts.speed ?? 60;
  const start = opts.startProgress ?? 0.3;
  const estDep = departureDate(f).getTime() + (opts.delayMin ?? delayFor(f)) * MIN;
  let e0 = start * f.durationMin;
  // never start the demo parked on the ground during a layover
  const { t1, layover } = legTimes(f);
  if (f.via && e0 >= t1 - 5 && e0 <= t1 + layover) e0 = t1 + layover + 3;
  return estDep + e0 * MIN + (realNowMs - startedAtMs) * speed;
}

// ---------- lookups ----------
const normFlightNo = (s: string) => s.replace(/\s+/g, "").toUpperCase();
export const FLIGHT_NO_RE = /^([A-Z0-9]{2})\s?(\d{2,4})$/i;

/**
 * Find a flight by number on the routes given, around `nowMs`: today first,
 * then yesterday (in case it is still airborne), then tomorrow.
 */
export function findFlightByNumberNear(flightNumber: string, routes: Array<[string, string]>, nowMs: number, date?: string) {
  const target = normFlightNo(flightNumber);
  const today = toISODate(new Date(nowMs));
  const dates = date ? [date] : [today, addDays(today, -1), addDays(today, 1)];
  const seen = new Set<string>();
  for (const d of dates) {
    for (const [from, to] of routes) {
      const k = `${from}-${to}`;
      if (seen.has(`${k}-${d}`)) continue;
      seen.add(`${k}-${d}`);
      const hit = generateFlights({ from, to, date: d }).find((x) => normFlightNo(x.flightNumber) === target);
      if (hit) return hit;
    }
  }
  return null;
}

/** Flights from the generator that are actually in the air at `nowMs`. */
export function findLiveFlights(routes: Array<[string, string]>, nowMs: number, limit = 4) {
  const today = toISODate(new Date(nowMs));
  const live: Array<{ flight: Flight; status: FlightStatus }> = [];
  for (const d of [today, addDays(today, -1)]) {
    for (const [from, to] of routes) {
      for (const f of generateFlights({ from, to, date: d })) {
        const s = getFlightStatus(f, nowMs);
        if (s.phase === "IN_AIR" && s.progress > 0.08 && s.progress < 0.92) live.push({ flight: f, status: s });
      }
    }
  }
  // one per route, spread across domestic / international, most interesting first
  const picked: typeof live = [];
  const usedRoutes = new Set<string>();
  const byInterest = live.sort((a, b) => Math.abs(0.5 - a.status.progress) - Math.abs(0.5 - b.status.progress));
  const isDom = (x: (typeof live)[number]) => getAirport(x.flight.from)!.country === "India" && getAirport(x.flight.to)!.country === "India";
  // up to half domestic first (when any are flying), then fill with the rest
  const order = [...byInterest.filter(isDom).slice(0, Math.ceil(limit / 2)), ...byInterest];
  for (const x of order) {
    const k = [x.flight.from, x.flight.to].sort().join("-");
    if (usedRoutes.has(k)) continue;
    usedRoutes.add(k);
    picked.push(x);
    if (picked.length >= limit) break;
  }
  return picked;
}
