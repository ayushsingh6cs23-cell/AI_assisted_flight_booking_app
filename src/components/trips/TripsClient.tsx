"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Briefcase, ChevronRight, LogIn, Navigation, Plane, Ticket } from "lucide-react";
import type { BookingDTO } from "@/lib/bookings";
import { getAirport } from "@/lib/data/airports";
import { inr, prettyDate } from "@/lib/format";
import { AirlineLogo, EmptyState } from "@/components/ui/primitives";
import { useSession } from "@/components/providers/SessionProvider";
import { TripTrackWidget } from "@/components/track/TripTrackWidget";

type Tab = "UPCOMING" | "COMPLETED" | "CANCELLED";
const TABS: Array<{ key: Tab; label: string }> = [
  { key: "UPCOMING", label: "Upcoming" },
  { key: "COMPLETED", label: "Past" },
  { key: "CANCELLED", label: "Cancelled" },
];

export const STATUS_CHIP: Record<BookingDTO["status"], { label: string; cls: string }> = {
  UPCOMING: { label: "Confirmed", cls: "bg-mint-50 text-mint" },
  COMPLETED: { label: "Completed", cls: "bg-canvas text-muted" },
  CANCELLED: { label: "Cancelled", cls: "bg-coral-50 text-coral" },
};

export function TripsClient() {
  const { user, loading: sessionLoading } = useSession();
  const [bookings, setBookings] = useState<BookingDTO[] | null>(null);
  const [tab, setTab] = useState<Tab>("UPCOMING");

  useEffect(() => {
    if (!user) return;
    fetch("/api/bookings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setBookings(d.bookings ?? []))
      .catch(() => setBookings([]));
  }, [user]);

  if (!sessionLoading && !user) {
    return (
      <EmptyState icon={LogIn} title="Log in to see your trips" action={<Link href="/login?next=/trips" className="btn-primary">Log in</Link>}>
        Your bookings, boarding passes and refunds live here.
      </EmptyState>
    );
  }

  const list = (bookings ?? [])
    .filter((b) => b.status === tab)
    .sort((a, b) => (tab === "UPCOMING" ? a.departsAt.localeCompare(b.departsAt) : b.departsAt.localeCompare(a.departsAt)));

  return (
    <div>
      <div className="card mb-5 inline-flex p-1">
        {TABS.map(({ key, label }) => {
          const n = bookings?.filter((b) => b.status === key).length ?? 0;
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={clsx("rounded-xl px-4 py-2 text-sm font-semibold transition", tab === key ? "bg-navy text-white" : "text-muted hover:text-navy")}
            >
              {label}
              {bookings && <span className={clsx("ml-2 text-xs", tab === key ? "text-sunshine" : "")}>{n}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {!bookings && Array.from({ length: 2 }, (_, i) => <div key={i} className="skeleton h-32" />)}
        {bookings && list.length === 0 && (
          <EmptyState
            icon={tab === "UPCOMING" ? Plane : Briefcase}
            title={tab === "UPCOMING" ? "No upcoming trips" : tab === "COMPLETED" ? "No past trips yet" : "No cancelled trips"}
            action={tab === "UPCOMING" ? <Link href="/" className="btn-cta">Find a flight</Link> : undefined}
          >
            {tab === "UPCOMING" ? "Book a flight, or just ask SkyMate, and it'll show up here." : "Nothing to show here."}
          </EmptyState>
        )}
        {list.map((b) => (
          <TripCard key={b.id} b={b} />
        ))}
      </div>
    </div>
  );
}

function TripCard({ b }: { b: BookingDTO }) {
  const f = b.flight;
  const from = getAirport(f.from);
  const to = getAirport(f.to);
  const chip = STATUS_CHIP[b.status];
  return (
    <div className={clsx("card overflow-hidden transition hover:shadow-lift", b.status === "CANCELLED" && "opacity-75")}>
      <Link href={`/trips/${b.pnr}`} className="grid gap-4 p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
        <AirlineLogo code={f.airline} size={44} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-bold">{f.from}</span>
            <Plane className="h-4 w-4 rotate-45 text-muted" />
            <span className="text-lg font-bold">{f.to}</span>
            <span className={clsx("chip", chip.cls)}>{chip.label}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {from?.city} → {to?.city} · {prettyDate(f.date, { year: "numeric" })} · {f.departTime} · {f.airlineName} {f.flightNumber}
          </p>
          <p className="mt-1 text-xs text-muted">
            {b.passengers.length} traveller{b.passengers.length > 1 ? "s" : ""} · Seats {b.seats.join(", ")}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          <div className="sm:text-right">
            <p className="text-[11px] uppercase tracking-widest text-muted">PNR</p>
            <p className="font-bold tracking-widest">{b.pnr}</p>
          </div>
          <p className="font-bold text-sunset">{inr(b.amount)}</p>
        </div>
      </Link>
      {b.status === "UPCOMING" && <TripTrackWidget flight={b.flight} pnr={b.pnr} />}
      <div className="flex border-t border-line text-xs font-semibold">
        <Link href={`/trips/${b.pnr}`} className="flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sky hover:bg-sky-50">
          <Ticket className="h-3.5 w-3.5" /> {b.status === "CANCELLED" ? "View booking" : "Boarding pass"}
        </Link>
        {b.status === "UPCOMING" && (
          <Link href={`/track?pnr=${b.pnr}`} className="flex flex-1 items-center justify-center gap-1.5 border-l border-line py-2.5 text-mint hover:bg-mint-50">
            <Navigation className="h-3.5 w-3.5" /> Track
          </Link>
        )}
        <Link href={`/trips/${b.pnr}`} className="hidden items-center px-4 text-muted hover:text-navy sm:flex" aria-label="Open">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
