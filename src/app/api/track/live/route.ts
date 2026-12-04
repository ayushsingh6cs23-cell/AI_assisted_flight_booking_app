import { getAirport } from "@/lib/data/airports";
import { TRACKING_ROUTES } from "@/lib/data/routes";
import { findLiveFlights } from "@/lib/tracking";

/** Generated flights that are in the air right now. */
export async function GET() {
  const live = findLiveFlights(TRACKING_ROUTES, Date.now(), 4).map(({ flight }) => ({
    flight,
    origin: getAirport(flight.from),
    destination: getAirport(flight.to),
  }));
  return Response.json({ flights: live }, { headers: { "Cache-Control": "no-store" } });
}
