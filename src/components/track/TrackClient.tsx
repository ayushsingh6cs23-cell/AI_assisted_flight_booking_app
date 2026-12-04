"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import {
  Compass,
  Gauge,
  Loader2,
  MapPinned,
  Mountain,
  Navigation,
  Plane,
  Radar,
  Search,
  Sparkles,
  Ticket,
  Timer,
  XCircle,
} from "lucide-react";
import type { Flight } from "@/lib/flights";
import type { Airport } from "@/lib/data/airports";
import { getAirport } from "@/lib/data/airports";
import { demoNow, formatDuration, getFlightStatus, routePath, type FlightStatus } from "@/lib/tracking";
import { durationLabel, num, prettyDate, toISODate } from "@/lib/format";
import { AirlineLogo, EmptyState } from "@/components/ui/primitives";
import { useSession } from "@/components/providers/SessionProvider";
import type { BookingDTO } from "@/lib/bookings";
import { DelayChip, StatusPill } from "./StatusPill";

const TrackMap = dynamic(() => import("./TrackMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-2xl" />,
});

type BookingInfo = {
  pnr: string;
  status: BookingDTO["status"];
  passengers?: string[];
  seats?: string[];
  gate?: string;
  terminal?: string;
};
type Result = { kind: "booking" | "flight"; flight: Flight; origin: Airport; destination: Airport; via: Airport | null; booking: BookingInfo | null };
type LookupError = { message: string; suggestions: Array<{ query: string; date?: string; label: string }>; needsLogin?: boolean };

const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
const fmtDay = (ms: number) => {
  const d = new Date(ms);
  return toISODate(d) === toISODate(new Date()) ? "Today" : prettyDate(toISODate(d));
};

/** 1-second clock */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function TrackClient({ initial }: { initial: { pnr?: string; flight?: string; date?: string } }) {
  const { user } = useSession();
  const now = useNow();
  const [q, setQ] = useState(initial.pnr ?? initial.flight ?? "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<LookupError | null>(null);
  const [demoStart, setDemoStart] = useState<number | null>(null);
  const [recent, setRecent] = useState<BookingDTO[] | null>(null);
  const [live, setLive] = useState<Array<{ flight: Flight; origin: Airport; destination: Airport }> | null>(null);

  const lookup = useCallback(async (query: string, date?: string) => {
    const qq = query.trim();
    if (!qq) return;
    setLoading(true);
    setError(null);
    setDemoStart(null);
    try {
      const p = new URLSearchParams({ q: qq });
      if (date) p.set("date", date);
      const r = await fetch(`/api/track?${p}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) {
        setResult(null);
        setError({ message: d.error ?? "Not found", suggestions: d.suggestions ?? [], needsLogin: d.needsLogin });
        return;
      }
      setResult({ kind: d.kind, flight: d.flight, origin: d.origin, destination: d.destination, via: d.via, booking: d.booking ?? null });
      const url = d.kind === "booking" ? `/track?pnr=${d.booking.pnr}` : `/track?flight=${encodeURIComponent(d.flight.flightNumber)}&date=${d.flight.date}`;
      window.history.replaceState(null, "", url);
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  // initial lookup from the URL (?pnr= / ?flight=)
  useEffect(() => {
    const first = initial.pnr ?? initial.flight;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time lookup from the URL
    if (first) void lookup(first, initial.date);
  }, [initial.pnr, initial.flight, initial.date, lookup]);

  useEffect(() => {
    fetch("/api/track/live", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setLive(d.flights ?? []))
      .catch(() => setLive([]));
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch("/api/bookings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { bookings?: BookingDTO[] }) =>
        setRecent(
          (d.bookings ?? [])
            .sort((a, b) => (a.status === "UPCOMING" ? -1 : 0) - (b.status === "UPCOMING" ? -1 : 0) || b.createdAt.localeCompare(a.createdAt))
            .slice(0, 4)
        )
      )
      .catch(() => setRecent([]));
  }, [user]);

  const cancelled = result?.booking?.status === "CANCELLED";
  const clock = result && demoStart !== null ? demoNow(result.flight, demoStart, now) : now;
  const status: FlightStatus | null = result ? getFlightStatus(result.flight, clock) : null;
  const path = useMemo(() => (result ? routePath(result.flight) : null), [result]);

  function trackLive(l: { flight: Flight; origin: Airport; destination: Airport }) {
    setError(null);
    setDemoStart(null);
    setQ(l.flight.flightNumber);
    setResult({ kind: "flight", flight: l.flight, origin: l.origin, destination: l.destination, via: l.flight.via ? getAirport(l.flight.via) ?? null : null, booking: null });
    window.history.replaceState(null, "", `/track?flight=${encodeURIComponent(l.flight.flightNumber)}&date=${l.flight.date}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-6">
      {/* Search */}
      <div className="card p-4 sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(q);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value.toUpperCase())}
              placeholder="PNR (e.g. 6759K6) or flight number (e.g. 6E 2134)"
              className="input h-12 pl-10 text-base tracking-wide"
              aria-label="PNR or flight number"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary h-12 px-6">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />} Track
          </button>
        </form>
        {recent && recent.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Recent bookings</span>
            {recent.map((b) => (
              <button
                key={b.pnr}
                onClick={() => {
                  setQ(b.pnr);
                  void lookup(b.pnr);
                }}
                className={clsx(
                  "chip ring-1 transition",
                  b.status === "CANCELLED" ? "bg-coral-50 text-coral ring-coral/20" : "bg-sky-50 text-sky ring-sky/15 hover:bg-sky hover:text-white"
                )}
              >
                <Ticket className="h-3 w-3" /> {b.pnr} · {b.flight.from}→{b.flight.to}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Not found */}
      {error && (
        <EmptyState
          icon={MapPinned}
          title={error.message}
          action={error.needsLogin ? <Link href="/login?next=/track" className="btn-primary">Log in</Link> : undefined}
        >
          {error.suggestions.length > 0 ? (
            <>
              <p>Check the code and try again, or track one of these:</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {error.suggestions.map((s) => (
                  <button
                    key={s.query + s.label}
                    onClick={() => {
                      setQ(s.query);
                      void lookup(s.query, s.date);
                    }}
                    className="chip bg-sky-50 text-sky ring-1 ring-sky/15 hover:bg-sky hover:text-white"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            "Check the PNR or flight number and try again."
          )}
        </EmptyState>
      )}

      {/* Result */}
      {result && status && path && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="card relative h-[380px] overflow-hidden p-1.5 sm:h-[460px] lg:h-[580px]">
            <TrackMap
              points={path.points}
              index={status.pathIndex}
              position={status.position}
              heading={status.heading}
              origin={result.origin}
              destination={result.destination}
              via={result.via}
              showPlane={status.airborne || status.phase === "LAYOVER"}
              fitKey={result.flight.id}
              muted={cancelled}
            />
            {demoStart !== null && (
              <span className="pointer-events-none absolute right-4 top-4 z-[500] flex items-center gap-1.5 rounded-full bg-sunset px-3 py-1 text-[11px] font-bold text-white shadow-soft">
                <Sparkles className="h-3 w-3" /> SIMULATED · 60× SPEED
              </span>
            )}
          </div>

          <aside className="card space-y-5 p-5">
            {/* header */}
            <div className="flex items-start gap-3">
              <AirlineLogo code={result.flight.airline} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold leading-tight">{result.flight.flightNumber}</p>
                <p className="truncate text-xs text-muted">
                  {result.flight.airlineName} · {result.flight.aircraft}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusPill phase={cancelled ? "CANCELLED" : status.phase} />
                <DelayChip delayMin={status.delayMin} phase={cancelled ? "CANCELLED" : status.phase} />
              </div>
            </div>

            {cancelled ? (
              <div className="rounded-2xl border border-coral/30 bg-coral-50 p-4 text-sm text-coral">
                <p className="flex items-center gap-2 font-semibold">
                  <XCircle className="h-4 w-4" /> Booking {result.booking?.pnr} was cancelled
                </p>
                <p className="mt-1 text-xs">The amount was refunded to your wallet. There&apos;s nothing to track for this booking.</p>
                <Link href={`/trips/${result.booking?.pnr}`} className="mt-3 inline-block text-xs font-semibold underline">
                  View booking
                </Link>
              </div>
            ) : (
              <>
                {/* route + times */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                  <div>
                    <p className="text-3xl font-bold leading-none">{result.flight.from}</p>
                    <p className="mt-1 truncate text-xs text-muted">{result.origin.city}</p>
                    <p className="mt-2 text-[10px] uppercase tracking-wider text-muted">{status.minutesToDeparture > 0 ? "Departs" : "Departed"}</p>
                    <p className={clsx("text-sm font-bold", status.delayMin ? "text-coral" : "text-navy")}>{fmtTime(status.estimatedDeparture)}</p>
                    {status.delayMin > 0 && <p className="text-[11px] text-muted line-through">{fmtTime(status.scheduledDeparture)}</p>}
                    <p className="text-[11px] text-muted">{fmtDay(status.estimatedDeparture)}</p>
                  </div>
                  <div className="pt-2 text-center text-[11px] text-muted">
                    <Plane className="mx-auto h-4 w-4 rotate-45 text-sky" />
                    {durationLabel(result.flight.durationMin)}
                    {result.flight.via && <p>via {result.flight.via}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold leading-none">{result.flight.to}</p>
                    <p className="mt-1 truncate text-xs text-muted">{result.destination.city}</p>
                    <p className="mt-2 text-[10px] uppercase tracking-wider text-muted">{status.phase === "LANDED" ? "Arrived" : "ETA"}</p>
                    <p className={clsx("text-sm font-bold", status.delayMin ? "text-coral" : "text-navy")}>{fmtTime(status.estimatedArrival)}</p>
                    {status.delayMin > 0 && <p className="text-[11px] text-muted line-through">{fmtTime(status.scheduledArrival)}</p>}
                    <p className="text-[11px] text-muted">{fmtDay(status.estimatedArrival)}</p>
                  </div>
                </div>

                {/* progress */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold">{status.detail}</span>
                    <span className="font-bold text-sky">{Math.round(status.progress * 100)}%</span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-canvas ring-1 ring-line">
                    <div className="h-full rounded-full bg-sky transition-[width] duration-1000 ease-linear" style={{ width: `${status.progress * 100}%` }} />
                    <Plane
                      className="absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rotate-45 text-sunset transition-[left] duration-1000 ease-linear"
                      style={{ left: `${Math.min(97, Math.max(3, status.progress * 100))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-muted">
                    <span>{num(status.distanceKm.covered)} km flown</span>
                    <span>{num(status.distanceKm.remaining)} km to go</span>
                  </div>
                </div>

                {/* live stats */}
                <dl className="grid grid-cols-2 gap-2.5">
                  <Stat icon={Mountain} label="Altitude" value={status.altitudeFt ? `${num(status.altitudeFt)} ft` : "On ground"} />
                  <Stat icon={Gauge} label="Ground speed" value={status.speedKmh ? `${num(status.speedKmh)} km/h` : "0 km/h"} />
                  <Stat icon={Compass} label="Heading" value={status.airborne ? `${Math.round(status.heading)}°` : "—"} />
                  <Stat
                    icon={Timer}
                    label={status.minutesToDeparture > 0 ? "Departs in" : status.phase === "LANDED" ? "Landed" : "Arrives in"}
                    value={
                      status.minutesToDeparture > 0
                        ? formatDuration(status.minutesToDeparture)
                        : status.phase === "LANDED"
                          ? fmtTime(status.estimatedArrival)
                          : formatDuration(status.minutesToArrival)
                    }
                  />
                </dl>

                {result.booking && (
                  <div className="rounded-xl bg-canvas p-3 text-xs">
                    <p className="font-semibold text-navy">
                      PNR {result.booking.pnr}
                      {result.booking.gate && ` · Terminal ${result.booking.terminal} · Gate ${result.booking.gate}`}
                    </p>
                    {result.booking.passengers && (
                      <p className="mt-0.5 text-muted">
                        {result.booking.passengers.join(", ")} · Seat{(result.booking.seats?.length ?? 0) > 1 ? "s" : ""} {result.booking.seats?.join(", ")}
                      </p>
                    )}
                    <Link href={`/trips/${result.booking.pnr}`} className="mt-1 inline-block font-semibold text-sky hover:underline">
                      Open boarding pass
                    </Link>
                  </div>
                )}

                {/* demo mode */}
                <div className={clsx("rounded-2xl border p-3.5 transition", demoStart !== null ? "border-sunset/40 bg-sunset-50" : "border-line")}>
                  <label className="flex cursor-pointer items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <Sparkles className="h-4 w-4 text-sunset" /> Simulate live flight
                      </span>
                      <span className="block text-[11px] text-muted">Starts 30% into the trip and flies at 60× speed</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={demoStart !== null}
                      onClick={() => setDemoStart((d) => (d === null ? Date.now() : null))}
                      className={clsx("relative h-7 w-12 shrink-0 rounded-full transition", demoStart !== null ? "bg-sunset" : "bg-line")}
                    >
                      <span className={clsx("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", demoStart !== null ? "left-6" : "left-1")} />
                    </button>
                  </label>
                  {demoStart !== null && status.phase === "LANDED" && (
                    <button onClick={() => setDemoStart(Date.now())} className="mt-2 text-xs font-semibold text-sunset hover:underline">
                      ↺ Replay flight
                    </button>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Live right now */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-mint" />
              </span>
              Live right now
            </h2>
            <p className="text-xs text-muted">Flights in the air at this moment. Tap one to follow it on the map.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {!live && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-32" />)}
          {live?.map((l) => {
            const s = getFlightStatus(l.flight, now);
            const active = result?.flight.id === l.flight.id;
            return (
              <button
                key={l.flight.id}
                onClick={() => trackLive(l)}
                className={clsx("card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift", active && "ring-2 ring-sky")}
              >
                <div className="flex items-center gap-2">
                  <AirlineLogo code={l.flight.airline} size={28} />
                  <span className="text-sm font-bold">{l.flight.flightNumber}</span>
                  <span className="ml-auto">
                    <StatusPill phase={s.phase} size="sm" />
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  {l.flight.from} → {l.flight.to}
                </p>
                <p className="truncate text-[11px] text-muted">
                  {l.origin.city} to {l.destination.city}
                </p>
                <div className="mt-2.5 h-1.5 rounded-full bg-canvas">
                  <div className="h-full rounded-full bg-sky transition-[width] duration-1000" style={{ width: `${s.progress * 100}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-muted">
                  {s.airborne ? `${num(s.altitudeFt)} ft · ${num(s.speedKmh)} km/h` : s.label} · ETA {fmtTime(s.estimatedArrival)}
                </p>
              </button>
            );
          })}
          {live && live.length === 0 && <p className="text-sm text-muted">No flights in the air right now.</p>}
        </div>
      </section>

      {!result && !error && !loading && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <Navigation className="h-3.5 w-3.5" /> Tip: open any upcoming trip and turn on <b>Simulate live flight</b> to watch it fly during a demo.
        </p>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Plane; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
        <Icon className="h-3.5 w-3.5" /> {label}
      </dt>
      <dd className="mt-1 text-sm font-bold">{value}</dd>
    </div>
  );
}
