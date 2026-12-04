"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import clsx from "clsx";
import { Plane } from "lucide-react";
import type { BookingDTO, BookingPassenger } from "@/lib/bookings";
import { getAirport } from "@/lib/data/airports";
import { getAirline } from "@/lib/data/airlines";
import { cabinLabel, durationLabel, prettyDate } from "@/lib/format";
import { AirlineLogo } from "@/components/ui/primitives";

/** One boarding pass (per passenger) with a dashed tear line and a QR code containing the PNR. */
export function BoardingPass({ b, p, seat, index }: { b: BookingDTO; p: BookingPassenger; seat: string; index: number }) {
  const f = b.flight;
  const from = getAirport(f.from)!;
  const to = getAirport(f.to)!;
  const airline = getAirline(f.airline);
  const cancelled = b.status === "CANCELLED";
  const [qr, setQr] = useState<string | null>(null);
  const seq = String(index + 1).padStart(3, "0");

  useEffect(() => {
    // PNR first so any QR reader shows it immediately
    const payload = `PNR:${b.pnr}|${f.flightNumber.replace(" ", "")}|${f.date}|${f.from}-${f.to}|${p.lastName.toUpperCase()}/${p.firstName.toUpperCase()}|SEAT:${seat}|SEQ:${seq}`;
    QRCode.toDataURL(payload, { margin: 1, width: 220, color: { dark: "#05203C", light: "#FFFFFF" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [b.pnr, f, p, seat, seq]);

  return (
    <article className="boarding-pass relative overflow-hidden rounded-3xl border border-line bg-surface shadow-soft print:shadow-none">
      {cancelled && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <span className="-rotate-12 rounded-xl border-4 border-coral px-6 py-2 text-3xl font-bold tracking-widest text-coral/80">CANCELLED</span>
        </div>
      )}
      <div className={clsx("grid md:grid-cols-[1fr_auto]", cancelled && "opacity-50")}>
        {/* main stub */}
        <div>
          <div className="flex items-center gap-3 px-6 py-4 text-white" style={{ background: "linear-gradient(120deg,#05203C 0%,#0b3260 60%,#0770E3 100%)" }}>
            <AirlineLogo code={f.airline} size={36} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{airline.name}</p>
              <p className="text-[11px] text-white/70">Boarding pass · {cabinLabel(f.cabin)}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[10px] uppercase tracking-widest text-white/60">Flight</p>
              <p className="font-bold">{f.flightNumber}</p>
            </div>
          </div>

          <div className="px-6 py-5">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div>
                <p className="text-4xl font-bold leading-none sm:text-5xl">{f.from}</p>
                <p className="mt-1 truncate text-xs text-muted">{from.city}</p>
              </div>
              <div className="flex flex-col items-center text-muted">
                <Plane className="h-5 w-5 rotate-45 text-sky" />
                <span className="mt-1 text-[10px]">{durationLabel(f.durationMin)}</span>
              </div>
              <div className="text-right">
                <p className="text-4xl font-bold leading-none sm:text-5xl">{f.to}</p>
                <p className="mt-1 truncate text-xs text-muted">{to.city}</p>
              </div>
            </div>

            <div className="mt-5">
              <p className="text-[10px] uppercase tracking-widest text-muted">Passenger</p>
              <p className="text-lg font-bold uppercase">{p.lastName} / {p.firstName}</p>
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-6">
              <Item label="Date" value={prettyDate(f.date)} />
              <Item label="Departs" value={f.departTime} />
              <Item label="Boarding" value={b.boardingTime} accent />
              <Item label="Terminal" value={b.terminal} />
              <Item label="Gate" value={b.gate} accent />
              <Item label="Seat" value={seat} accent />
            </dl>
          </div>
        </div>

        {/* tear-off stub */}
        <div className="relative border-t-2 border-dashed border-line md:w-60 md:border-l-2 md:border-t-0">
          {/* notches */}
          <span className="absolute -left-3 -top-3 hidden h-6 w-6 rounded-full border border-line bg-canvas md:block" />
          <span className="absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full border border-line bg-canvas md:block" />
          <div className="flex items-center gap-4 p-5 md:flex-col md:justify-center md:text-center">
            <div className="h-28 w-28 shrink-0 rounded-xl border border-line bg-white p-1.5 md:h-36 md:w-36">
              {/* eslint-disable-next-line @next/next/no-img-element -- QR is a data URL */}
              {qr ? <img src={qr} alt={`QR code for PNR ${b.pnr}`} className="h-full w-full" /> : <div className="skeleton h-full w-full" />}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted">PNR</p>
              <p className="text-2xl font-bold tracking-[0.25em]">{b.pnr}</p>
              <p className="mt-1 text-[11px] text-muted">
                {f.flightNumber} · Seat {seat} · Seq {seq}
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function Item({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-widest text-muted">{label}</dt>
      <dd className={clsx("text-base font-bold", accent && "text-sunset")}>{value}</dd>
    </div>
  );
}
