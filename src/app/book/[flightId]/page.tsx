import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { getFlightById } from "@/lib/flights";
import { getSessionUser } from "@/lib/auth";
import { bookingOpen, isInternational, listTravellers, travellerDTO } from "@/lib/bookings";
import { buildSearchUrl } from "@/lib/urls";
import { BookingClient } from "@/components/booking/BookingClient";
import { EmptyState } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Book flight" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * /book/[flightId]?pax=2&autofill=<travellerId>[,<travellerId>]
 * `autofill` makes the form type itself on load (used by the AI agent).
 */
export default async function BookPage(props: PageProps<"/book/[flightId]">) {
  const { flightId } = await props.params;
  const sp = await props.searchParams;
  const flight = getFlightById(flightId);
  if (!flight) notFound();

  const pax = Math.min(9, Math.max(1, Number(first(sp.pax)) || 1));
  const autofill = first(sp.autofill);

  const user = await getSessionUser();
  if (!user) {
    const qs = new URLSearchParams({ pax: String(pax) });
    if (autofill) qs.set("autofill", autofill);
    redirect(`/login?next=${encodeURIComponent(`/book/${flightId}?${qs}`)}`);
  }

  if (!bookingOpen(flight)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <EmptyState
          icon={Clock}
          title="Booking has closed for this flight"
          action={<Link href={buildSearchUrl({ from: flight.from, to: flight.to, date: flight.date })} className="btn-primary">See other flights</Link>}
        >
          {flight.flightNumber} departs at {flight.departTime}. Online booking closes 30 minutes before departure.
        </EmptyState>
      </div>
    );
  }

  const travellers = listTravellers(user.id).map(travellerDTO);
  const autofillIds = autofill ? autofill.split(",").map((s) => s.trim()).filter(Boolean) : [];

  return (
    <BookingClient
      flight={flight}
      pax={pax}
      international={isInternational(flight)}
      travellers={travellers}
      autofillIds={autofillIds}
    />
  );
}
