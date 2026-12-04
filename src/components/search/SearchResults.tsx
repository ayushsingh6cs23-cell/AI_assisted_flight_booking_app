"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, Moon, PlaneTakeoff, SearchX, SlidersHorizontal, Sparkles, Sun, Sunrise, Sunset, X } from "lucide-react";
import type { Flight, FlightBadge } from "@/lib/flights";
import type { Airport } from "@/lib/data/airports";
import { getAirline } from "@/lib/data/airlines";
import { cabinLabel, durationLabel, inr, prettyDate, todayISO, type Cabin } from "@/lib/format";
import { FlightCard, FlightCardSkeleton } from "./FlightCard";
import { buildSearchUrl } from "@/lib/urls";
import { AirlineLogo, EmptyState } from "@/components/ui/primitives";

export type SearchQuery = {
  from: string;
  to: string;
  date: string;
  pax: number;
  cabin: Cabin;
  maxPrice?: number;
  time?: string;
  stops?: string;
  sort?: string;
  ai?: boolean;
};

type ApiResult = {
  origin: Airport;
  destination: Airport;
  flights: Flight[];
  badges: Record<string, FlightBadge[]>;
  calendar: { date: string; minPrice: number | null }[];
};

type Bucket = "early" | "morning" | "afternoon" | "evening";
const BUCKETS: Array<{ key: Bucket; label: string; range: string; from: number; to: number; icon: typeof Sun }> = [
  { key: "early", label: "Early", range: "00–06", from: 0, to: 360, icon: Moon },
  { key: "morning", label: "Morning", range: "06–12", from: 360, to: 720, icon: Sunrise },
  { key: "afternoon", label: "Afternoon", range: "12–18", from: 720, to: 1080, icon: Sun },
  { key: "evening", label: "Evening", range: "18–24", from: 1080, to: 1440, icon: Sunset },
];
const bucketOf = (min: number): Bucket => BUCKETS.find((b) => min >= b.from && min < b.to)?.key ?? "evening";
const timeParamToBucket = (t?: string): Bucket | null =>
  t === "night" ? "evening" : BUCKETS.some((b) => b.key === t) ? (t as Bucket) : null;

type SortKey = "best" | "cheapest" | "fastest" | "earliest";

export function SearchResults({ query }: { query: SearchQuery }) {
  const [data, setData] = useState<ApiResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // filters
  const [priceCap, setPriceCap] = useState<number | null>(query.maxPrice ?? null);
  const [stops, setStops] = useState<Set<number>>(() => new Set(query.stops === "0" ? [0] : query.stops === "1" ? [1] : []));
  const [airlines, setAirlines] = useState<Set<string>>(new Set());
  const [buckets, setBuckets] = useState<Set<Bucket>>(() => {
    const b = timeParamToBucket(query.time);
    return new Set(b ? [b] : []);
  });
  const [sort, setSort] = useState<SortKey>(
    (["cheapest", "fastest", "earliest"].includes(query.sort ?? "") ? query.sort : "best") as SortKey
  );
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    const p = new URLSearchParams({ from: query.from, to: query.to, date: query.date, pax: String(query.pax), cabin: query.cabin });
    fetch(`/api/flights/search?${p}`, { signal: ctrl.signal })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Search failed");
        setData(j);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => ctrl.abort();
  }, [query.from, query.to, query.date, query.pax, query.cabin]);

  const flights = useMemo(() => data?.flights ?? [], [data]);
  const minPrice = flights.length ? Math.min(...flights.map((f) => f.price)) : 0;
  const maxPrice = flights.length ? Math.max(...flights.map((f) => f.price)) : 0;
  const cap = priceCap === null ? maxPrice : Math.min(Math.max(priceCap, 0), maxPrice);

  const airlineOptions = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of flights) m.set(f.airline, Math.min(m.get(f.airline) ?? Infinity, f.price));
    return [...m.entries()].sort((a, b) => a[1] - b[1]);
  }, [flights]);

  const filtered = useMemo(() => {
    const list = flights.filter(
      (f) =>
        f.price <= cap &&
        (stops.size === 0 || stops.has(f.stops)) &&
        (airlines.size === 0 || airlines.has(f.airline)) &&
        (buckets.size === 0 || buckets.has(bucketOf(f.departMin)))
    );
    const badges = data?.badges ?? {};
    const score = (f: Flight) => {
      const pr = (f.price - minPrice) / (maxPrice - minPrice || 1);
      const du = f.durationMin / Math.max(...flights.map((x) => x.durationMin));
      return 0.6 * pr + 0.4 * du - (badges[f.id]?.includes("best") ? 1 : 0);
    };
    const sorters: Record<SortKey, (a: Flight, b: Flight) => number> = {
      best: (a, b) => score(a) - score(b),
      cheapest: (a, b) => a.price - b.price || a.departMin - b.departMin,
      fastest: (a, b) => a.durationMin - b.durationMin || a.price - b.price,
      earliest: (a, b) => a.departMin - b.departMin,
    };
    return [...list].sort(sorters[sort]);
  }, [flights, cap, stops, airlines, buckets, sort, data, minPrice, maxPrice]);

  const activeFilterCount = (priceCap !== null && cap < maxPrice ? 1 : 0) + stops.size + airlines.size + buckets.size;
  const resetFilters = () => {
    setPriceCap(null);
    setStops(new Set());
    setAirlines(new Set());
    setBuckets(new Set());
  };
  const toggle = <T,>(set: Set<T>, v: T, update: (s: Set<T>) => void) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    update(n);
  };

  const sortSummary = (k: SortKey) => {
    if (!filtered.length) return "";
    if (k === "cheapest") return inr(Math.min(...filtered.map((f) => f.price)));
    if (k === "fastest") return durationLabel(Math.min(...filtered.map((f) => f.durationMin)));
    if (k === "earliest") return [...filtered].sort((a, b) => a.departMin - b.departMin)[0].departTime;
    return "Price + speed";
  };

  if (error) {
    return (
      <EmptyState icon={AlertTriangle} title="We couldn't run that search" action={<Link href="/" className="btn-primary">New search</Link>}>
        {error}
      </EmptyState>
    );
  }

  const filtersPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Filters</h3>
        {activeFilterCount > 0 && (
          <button onClick={resetFilters} className="text-xs font-semibold text-sky hover:underline">Reset all</button>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">Max price</span>
          <span className="text-sm font-bold text-sunset">{data ? inr(cap) : "—"}</span>
        </div>
        <input
          type="range"
          className="w-full"
          min={minPrice}
          max={maxPrice}
          step={50}
          value={cap}
          disabled={!data}
          onChange={(e) => setPriceCap(Number(e.target.value))}
          aria-label="Maximum price"
        />
        <div className="flex justify-between text-[11px] text-muted">
          <span>{inr(minPrice)}</span>
          <span>{inr(maxPrice)}</span>
        </div>
      </div>

      <div>
        <span className="label">Stops</span>
        {[
          { v: 0, label: "Non-stop" },
          { v: 1, label: "1 stop" },
        ].map(({ v, label }) => {
          const list = flights.filter((f) => f.stops === v);
          return (
            <label key={v} className={clsx("flex cursor-pointer items-center gap-2.5 py-1.5 text-sm", !list.length && "opacity-40")}>
              <input type="checkbox" checked={stops.has(v)} disabled={!list.length} onChange={() => toggle(stops, v, setStops)} className="h-4 w-4" />
              <span className="flex-1">{label}</span>
              <span className="text-xs text-muted">{list.length ? inr(Math.min(...list.map((f) => f.price))) : "—"}</span>
            </label>
          );
        })}
      </div>

      <div>
        <span className="label">Departure time</span>
        <div className="grid grid-cols-2 gap-2">
          {BUCKETS.map(({ key, label, range, icon: Icon }) => (
            <button
              key={key}
              onClick={() => toggle(buckets, key, setBuckets)}
              className={clsx(
                "rounded-xl border px-2 py-2.5 text-center transition",
                buckets.has(key) ? "border-sky bg-sky-50 text-sky" : "border-line hover:border-sky/40"
              )}
              aria-pressed={buckets.has(key)}
            >
              <Icon className="mx-auto h-4 w-4" />
              <span className="mt-1 block text-xs font-semibold">{label}</span>
              <span className="block text-[10px] text-muted">{range}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Airlines</span>
        {airlineOptions.map(([code, price]) => (
          <label key={code} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
            <input type="checkbox" checked={airlines.has(code)} onChange={() => toggle(airlines, code, setAirlines)} className="h-4 w-4" />
            <AirlineLogo code={code} size={22} />
            <span className="min-w-0 flex-1 truncate">{getAirline(code).name}</span>
            <span className="text-xs text-muted">{inr(price)}</span>
          </label>
        ))}
        {!data && <div className="skeleton h-24" />}
      </div>
    </div>
  );

  return (
    <div>
      {/* date strip */}
      <div className="card mb-5 flex overflow-x-auto p-1.5">
        {(data?.calendar ?? Array.from({ length: 7 }, () => null)).map((d, i) =>
          d ? (
            d.minPrice === null || d.date < todayISO() ? (
              <div key={d.date} aria-disabled className="min-w-24 flex-1 cursor-not-allowed select-none rounded-xl px-2 py-2 text-center opacity-40" title="Past date">
                <p className="text-xs">{prettyDate(d.date)}</p>
                <p className="text-xs">—</p>
              </div>
            ) : (
              <Link
                key={d.date}
                href={buildSearchUrl({ ...query, date: d.date })}
                className={clsx(
                  "min-w-24 flex-1 rounded-xl px-2 py-2 text-center transition",
                  d.date === query.date ? "bg-navy text-white" : "hover:bg-canvas"
                )}
              >
                <p className={clsx("text-xs", d.date === query.date ? "text-white/80" : "text-muted")}>{prettyDate(d.date)}</p>
                <p className={clsx("text-sm font-bold", d.date === query.date ? "text-sunshine" : d.minPrice === Math.min(...data!.calendar.filter((c) => c.minPrice !== null).map((c) => c.minPrice!)) ? "text-mint" : "text-navy")}>
                  {inr(d.minPrice)}
                </p>
              </Link>
            )
          ) : (
            <div key={i} className="min-w-24 flex-1 px-2 py-2">
              <div className="skeleton mx-auto h-3 w-16" />
              <div className="skeleton mx-auto mt-2 h-4 w-14" />
            </div>
          )
        )}
      </div>

      {query.ai && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-sky/20 bg-sky-50 px-4 py-3 text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky" />
          <p className="text-navy">
            <span className="font-semibold">SkyMate understood:</span> {data?.origin.city ?? query.from} → {data?.destination.city ?? query.to} on{" "}
            {prettyDate(query.date)}
            {query.maxPrice ? `, under ${inr(query.maxPrice)}` : ""}
            {query.time ? `, ${query.time} departures` : ""}
            {query.stops === "0" ? ", non-stop only" : ""}
            {query.pax > 1 ? `, ${query.pax} travellers` : ""}. Filters are applied below, so adjust them any time.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <div className="card sticky top-24 p-5">{filtersPanel}</div>
        </aside>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold">
                <PlaneTakeoff className="h-5 w-5 text-sky" />
                {data ? `${data.origin.city} → ${data.destination.city}` : `${query.from} → ${query.to}`}
              </h1>
              <p className="text-xs text-muted">
                {prettyDate(query.date, { year: "numeric" })} · {query.pax} {query.pax === 1 ? "adult" : "adults"} · {cabinLabel(query.cabin)}
                {data && ` · ${filtered.length} of ${flights.length} flights`}
              </p>
            </div>
            <button onClick={() => setShowFilters(true)} className="btn-ghost lg:hidden">
              <SlidersHorizontal className="h-4 w-4" /> Filters
              {activeFilterCount > 0 && <span className="chip bg-sky text-white">{activeFilterCount}</span>}
            </button>
          </div>

          <div className="card mb-4 grid grid-cols-2 overflow-hidden p-1 sm:grid-cols-4">
            {(["best", "cheapest", "fastest", "earliest"] as SortKey[]).map((k) => (
              <button
                key={k}
                onClick={() => setSort(k)}
                className={clsx("rounded-xl px-3 py-2.5 text-left transition", sort === k ? "bg-sky text-white" : "hover:bg-canvas")}
                aria-pressed={sort === k}
              >
                <span className="block text-xs font-semibold capitalize">{k}</span>
                <span className={clsx("block text-sm font-bold", sort === k ? "text-white" : "text-navy")}>{data ? sortSummary(k) : "…"}</span>
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {!data && Array.from({ length: 5 }, (_, i) => <FlightCardSkeleton key={i} />)}
            {data && filtered.map((f) => <FlightCard key={f.id} flight={f} badges={data.badges[f.id]} pax={query.pax} />)}
            {data && flights.length > 0 && filtered.length === 0 && (
              <EmptyState
                icon={SearchX}
                title="No flights match these filters"
                action={<button onClick={resetFilters} className="btn-primary">Reset filters</button>}
              >
                {flights.length} flights fly this route on {prettyDate(query.date)}. The cheapest is {inr(minPrice)}. Try widening the price or time filters.
              </EmptyState>
            )}
            {data && flights.length === 0 && (
              <EmptyState icon={SearchX} title="No flights on this route" action={<Link href="/" className="btn-primary">Try another route</Link>}>
                We couldn&apos;t find any flights for this date.
              </EmptyState>
            )}
          </div>
        </section>
      </div>

      {/* mobile filters drawer */}
      {showFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-navy/40" aria-label="Close filters" onClick={() => setShowFilters(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-surface p-5 pb-24">
            <button onClick={() => setShowFilters(false)} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-line" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            {filtersPanel}
            <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface p-4">
              <button onClick={() => setShowFilters(false)} className="btn-primary w-full">Show {filtered.length} flights</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
