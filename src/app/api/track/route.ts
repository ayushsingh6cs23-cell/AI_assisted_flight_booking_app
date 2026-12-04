import { getSessionUser } from "@/lib/auth";
import { getBookingByPnr, listBookings } from "@/lib/bookings";
import { getAirport } from "@/lib/data/airports";
import { TRACKING_ROUTES } from "@/lib/data/routes";
import { isValidISODate } from "@/lib/format";
import { findFlightByNumberNear, findLiveFlights, FLIGHT_NO_RE, getFlightStatus } from "@/lib/tracking";
import type { Flight } from "@/lib/flights";

/**
 * GET /api/track?q=<PNR | flight number>[&date=YYYY-MM-DD]
 * PNR → the signed-in user's booking (cancelled bookings return state only).
 * Flight number → today's / yesterday's / tomorrow's generated flights on the
 * user's booked routes + popular/long-haul routes.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toUpperCase();
  const dateParam = url.searchParams.get("date");
  const date = isValidISODate(dateParam) ? dateParam : undefined;
  const now = Date.now();
  if (!q) return Response.json({ error: "Enter a PNR or flight number" }, { status: 400 });

  const user = await getSessionUser();
  const bookings = user ? listBookings(user.id) : [];
  const payload = (flight: Flight, extra: Record<string, unknown>) =>
    Response.json(
      {
        ...extra,
        flight,
        origin: getAirport(flight.from),
        destination: getAirport(flight.to),
        via: flight.via ? getAirport(flight.via) : null,
        status: getFlightStatus(flight, now),
      },
      { headers: { "Cache-Control": "no-store" } }
    );

  // 1) PNR from the user's bookings
  if (/^[A-Z0-9]{6}$/.test(q) && user) {
    const b = getBookingByPnr(user.id, q);
    if (b) {
      return payload(b.flight, {
        kind: "booking",
        booking: {
          pnr: b.pnr,
          status: b.status,
          passengers: b.passengers.map((p) => `${p.firstName} ${p.lastName}`),
          seats: b.seats,
          gate: b.gate,
          terminal: b.terminal,
          cancelledAt: b.cancelledAt,
        },
      });
    }
  }

  // 2) Flight number
  const m = FLIGHT_NO_RE.exec(q);
  if (m) {
    const routes: Array<[string, string]> = [...bookings.map((b) => [b.flight.from, b.flight.to] as [string, string]), ...TRACKING_ROUTES];
    // a flight number on one of the user's bookings wins (exact date)
    const own = bookings.find((b) => b.flight.flightNumber.replace(/\s/g, "") === `${m[1]}${m[2]}` && b.status !== "CANCELLED");
    const flight = own?.flight ?? findFlightByNumberNear(`${m[1]} ${m[2]}`, routes, now, date);
    if (flight) return payload(flight, { kind: "flight", booking: own ? { pnr: own.pnr, status: own.status } : null });
  }

  // 3) Not found → friendly suggestions
  const suggestions = [
    ...bookings.filter((b) => b.status === "UPCOMING").slice(0, 3).map((b) => ({ query: b.pnr, label: `PNR ${b.pnr} · ${b.flight.from}→${b.flight.to}` })),
    ...findLiveFlights(TRACKING_ROUTES, now, 3).map((l) => ({ query: l.flight.flightNumber, date: l.flight.date, label: `${l.flight.flightNumber} · ${l.flight.from}→${l.flight.to} (in the air)` })),
  ];
  const looksLikePnr = /^[A-Z0-9]{6}$/.test(q) && !m;
  return Response.json(
    {
      error: looksLikePnr
        ? user
          ? `No booking with PNR ${q} on your account`
          : "Log in to track a booking by PNR"
        : `We couldn't find flight ${q} today`,
      needsLogin: looksLikePnr && !user,
      suggestions,
    },
    { status: 404 }
  );
}
