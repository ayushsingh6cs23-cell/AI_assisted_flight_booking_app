"use client";

import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Clock, Luggage, Plane, RotateCcw, Users } from "lucide-react";
import type { Flight, FlightBadge } from "@/lib/flights";
import { getAirport } from "@/lib/data/airports";
import { cabinLabel, durationLabel, inr } from "@/lib/format";
import { AirlineLogo, FlightBadgeChip } from "@/components/ui/primitives";

export function FlightCard({ flight: f, badges = [], pax }: { flight: Flight; badges?: FlightBadge[]; pax: number }) {
  const [open, setOpen] = useState(false);
  const from = getAirport(f.from)!;
  const to = getAirport(f.to)!;
  const via = f.via ? getAirport(f.via) : null;

  return (
    <article className={clsx("card overflow-hidden transition hover:shadow-lift", badges.includes("best") && "ring-1 ring-mint/40")}>
      {badges.length > 0 && (
        <div className="flex gap-1.5 px-5 pt-4">
          {badges.map((b) => (
            <FlightBadgeChip key={b} kind={b} />
          ))}
        </div>
      )}
      <div className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
        <div className="grid grid-cols-[auto_1fr] items-center gap-4">
          <AirlineLogo code={f.airline} size={44} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted">
              <span className="font-semibold text-navy">{f.airlineName}</span>
              <span>{f.flightNumber}</span>
            </div>
            <div className="mt-1.5 grid grid-cols-[auto_1fr_auto] items-center gap-3">
              <div>
                <p className="text-xl font-bold leading-none">{f.departTime}</p>
                <p className="mt-1 text-xs text-muted">{f.from}</p>
              </div>
              <div className="min-w-16 px-1 text-center">
                <p className="text-[11px] text-muted">{durationLabel(f.durationMin)}</p>
                <div className="relative my-1 h-px bg-line">
                  {f.stops > 0 && <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sunset bg-white" />}
                  <Plane className="absolute -right-1 -top-[7px] h-3.5 w-3.5 rotate-45 text-muted" />
                </div>
                <p className={clsx("text-[11px] font-semibold", f.stops ? "text-sunset" : "text-mint")}>
                  {f.stops ? `1 stop · ${f.via}` : "Non-stop"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold leading-none">
                  {f.arriveTime}
                  {f.dayOffset > 0 && <sup className="ml-0.5 text-[10px] font-semibold text-coral">+{f.dayOffset}</sup>}
                </p>
                <p className="mt-1 text-xs text-muted">{f.to}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-line pt-4 md:flex-col md:items-end md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div className="md:text-right">
            <p className="text-2xl font-bold text-sunset">{inr(f.price)}</p>
            <p className="text-[11px] text-muted">
              per adult{pax > 1 ? ` · ${inr(f.price * pax)} total` : ""}
            </p>
            {f.seatsLeft <= 6 && <p className="mt-0.5 text-[11px] font-semibold text-coral">Only {f.seatsLeft} seats left</p>}
          </div>
          <Link href={`/book/${f.id}?pax=${pax}`} className="btn-cta whitespace-nowrap px-6">
            Book now
          </Link>
        </div>
      </div>

      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-center gap-1 border-t border-line bg-canvas/60 py-2 text-xs font-medium text-sky hover:bg-sky-50"
        aria-expanded={open}
      >
        {open ? "Hide" : "Flight"} details
        <ChevronDown className={clsx("h-3.5 w-3.5 transition", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-4 border-t border-line px-5 py-4 text-sm sm:grid-cols-2">
              <div className="space-y-2">
                <p><span className="font-semibold">{f.departTime}</span> · {from.name} ({from.code})</p>
                {via && (
                  <p className="rounded-lg bg-sunset-50 px-3 py-2 text-xs text-sunset">
                    Change planes in {via.city} ({via.code}) · {durationLabel(f.layoverMin)} layover
                  </p>
                )}
                <p><span className="font-semibold">{f.arriveTime}</span> · {to.name} ({to.code})</p>
              </div>
              <ul className="grid grid-cols-2 gap-2 text-xs text-muted">
                <li className="flex items-center gap-2"><Plane className="h-3.5 w-3.5" /> {f.aircraft}</li>
                <li className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" /> {f.distanceKm.toLocaleString("en-IN")} km</li>
                <li className="flex items-center gap-2"><Luggage className="h-3.5 w-3.5" /> {f.baggageKg} kg check-in</li>
                <li className="flex items-center gap-2"><Users className="h-3.5 w-3.5" /> {cabinLabel(f.cabin)}</li>
                <li className={clsx("col-span-2 flex items-center gap-2", f.refundable ? "text-mint" : "text-coral")}>
                  <RotateCcw className="h-3.5 w-3.5" /> {f.refundable ? "Refundable fare (full refund to wallet)" : "Partially refundable (₹500 cancellation fee)"}
                </li>
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

export function FlightCardSkeleton() {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-4">
        <div className="skeleton h-11 w-11 rounded-full!" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3 w-28" />
          <div className="skeleton h-6 w-3/4" />
        </div>
        <div className="hidden space-y-2 md:block">
          <div className="skeleton h-7 w-24" />
          <div className="skeleton h-10 w-28" />
        </div>
      </div>
    </div>
  );
}
