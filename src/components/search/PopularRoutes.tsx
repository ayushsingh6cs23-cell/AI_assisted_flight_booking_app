"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Plane } from "lucide-react";
import { generateFlights } from "@/lib/flights";
import { getAirport } from "@/lib/data/airports";
import { addDays, durationLabel, inr, todayISO } from "@/lib/format";
import { buildSearchUrl } from "@/lib/urls";
import { Skeleton } from "@/components/ui/primitives";

const ROUTES: Array<[string, string, string]> = [
  ["DEL", "BOM", "#0770E3"],
  ["BOM", "GOI", "#00A698"],
  ["BLR", "DEL", "#FF690F"],
  ["DEL", "SXR", "#05203C"],
  ["MAA", "COK", "#FEBB02"],
  ["BOM", "DXB", "#E5484D"],
  ["HYD", "BLR", "#0b3260"],
  ["DEL", "SIN", "#00A698"],
];

type Card = { from: string; to: string; color: string; minPrice: number; fastest: number; nonstop: number; date: string };

export function PopularRoutes() {
  const [cards, setCards] = useState<Card[] | null>(null);

  useEffect(() => {
    // Fares are computed on the client for "tomorrow" in the user's timezone
    const date = addDays(todayISO(), 1);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- date-dependent data computed once on mount
    setCards(
      ROUTES.map(([from, to, color]) => {
        const fl = generateFlights({ from, to, date });
        return {
          from,
          to,
          color,
          date,
          minPrice: Math.min(...fl.map((f) => f.price)),
          fastest: Math.min(...fl.map((f) => f.durationMin)),
          nonstop: fl.filter((f) => f.stops === 0).length,
        };
      })
    );
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {!cards &&
        Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="card p-5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-3 h-4 w-24" />
            <Skeleton className="mt-6 h-7 w-28" />
          </div>
        ))}
      {cards?.map((c) => {
        const a = getAirport(c.from)!;
        const b = getAirport(c.to)!;
        return (
          <Link
            key={`${c.from}-${c.to}`}
            href={buildSearchUrl({ from: c.from, to: c.to, date: c.date })}
            className="card group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lift"
          >
            <span className="absolute inset-x-0 top-0 h-1" style={{ background: c.color }} />
            <div className="flex items-center gap-2 text-base font-semibold">
              {a.city.replace("New ", "")}
              <Plane className="h-3.5 w-3.5 text-muted" />
              {b.city}
            </div>
            <p className="mt-1 text-xs text-muted">
              {c.from} → {c.to} · {c.nonstop} non-stop · from {durationLabel(c.fastest)}
            </p>
            <div className="mt-5 flex items-end justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted">Tomorrow from</p>
                <p className="text-xl font-bold text-sunset">{inr(c.minPrice)}</p>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-sky-50 text-sky transition group-hover:bg-sky group-hover:text-white">
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
