import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Hammer } from "lucide-react";
import { getFlightById } from "@/lib/flights";
import { getAirport } from "@/lib/data/airports";
import { cabinLabel, durationLabel, inr, prettyDate } from "@/lib/format";
import { AirlineLogo } from "@/components/ui/primitives";
import { buildSearchUrl } from "@/lib/urls";

export const metadata: Metadata = { title: "Book flight" };

// Phase 1: flight summary only. The passenger form, autofill, seat map and
// wallet payment are added in Phase 2.
export default async function BookPage(props: PageProps<"/book/[flightId]">) {
  const { flightId } = await props.params;
  const sp = await props.searchParams;
  const pax = Math.min(9, Math.max(1, Number(sp.pax) || 1));
  const f = getFlightById(flightId);
  if (!f) notFound();
  const from = getAirport(f.from)!;
  const to = getAirport(f.to)!;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href={buildSearchUrl({ from: f.from, to: f.to, date: f.date, pax, cabin: f.cabin })} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-sky hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to results
      </Link>
      <div className="card p-6">
        <div className="flex items-center gap-3">
          <AirlineLogo code={f.airline} size={44} />
          <div>
            <p className="font-semibold">{f.airlineName} · {f.flightNumber}</p>
            <p className="text-xs text-muted">{prettyDate(f.date, { year: "numeric" })} · {cabinLabel(f.cabin)} · {f.aircraft}</p>
          </div>
          <p className="ml-auto text-2xl font-bold text-sunset">{inr(f.price * pax)}</p>
        </div>
        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div>
            <p className="text-2xl font-bold">{f.departTime}</p>
            <p className="text-sm">{from.city} ({from.code})</p>
          </div>
          <p className="text-center text-xs text-muted">{durationLabel(f.durationMin)}<br />{f.stops ? `via ${f.via}` : "Non-stop"}</p>
          <div className="text-right">
            <p className="text-2xl font-bold">{f.arriveTime}{f.dayOffset ? <sup className="text-xs text-coral"> +{f.dayOffset}</sup> : null}</p>
            <p className="text-sm">{to.city} ({to.code})</p>
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-4 text-sm text-muted">
        <Hammer className="h-5 w-5 text-sunset" />
        Passenger details, autofill, seat selection and wallet checkout are coming next.
      </div>
    </div>
  );
}
