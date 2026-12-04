"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Radar } from "lucide-react";
import type { Flight } from "@/lib/flights";
import { getFlightStatus } from "@/lib/tracking";
import { DelayChip, StatusPill } from "./StatusPill";

/** Compact live status for an upcoming trip card (refreshes every 30s). */
export function TripTrackWidget({ flight, pnr }: { flight: Flight; pnr: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client clock starts after hydration
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <div className="skeleton mx-5 mb-4 h-9" />;
  const s = getFlightStatus(flight, now);
  return (
    <Link href={`/track?pnr=${pnr}`} className="group mx-5 mb-4 flex items-center gap-3 rounded-xl bg-canvas px-3 py-2 text-xs transition hover:bg-sky-50">
      <StatusPill phase={s.phase} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-muted">{s.detail}</span>
          <DelayChip delayMin={s.delayMin} phase={s.phase} />
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-line">
          <div className="h-full rounded-full bg-sky" style={{ width: `${Math.max(2, s.progress * 100)}%` }} />
        </div>
      </div>
      <Radar className="h-4 w-4 shrink-0 text-sky opacity-60 group-hover:opacity-100" />
    </Link>
  );
}
