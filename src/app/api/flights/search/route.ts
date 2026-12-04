import { computeBadges, generateFlights, priceCalendar } from "@/lib/flights";
import { getAirport } from "@/lib/data/airports";
import { CABINS, isValidISODate, todayISO, type Cabin } from "@/lib/format";
import { jsonError } from "@/lib/auth";

/**
 * GET /api/flights/search?from=DEL&to=BOM&date=2026-12-11&pax=1&cabin=economy
 * Deterministic: same route + date returns the same flights every time.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const from = (url.searchParams.get("from") ?? "").toUpperCase();
  const to = (url.searchParams.get("to") ?? "").toUpperCase();
  const date = url.searchParams.get("date") ?? "";
  const pax = Math.min(9, Math.max(1, Number(url.searchParams.get("pax") ?? 1) || 1));
  const cabinParam = url.searchParams.get("cabin") ?? "economy";
  const cabin: Cabin = CABINS.some((c) => c.value === cabinParam) ? (cabinParam as Cabin) : "economy";

  const origin = getAirport(from);
  const dest = getAirport(to);
  if (!origin) return jsonError(`Unknown origin airport "${from}"`);
  if (!dest) return jsonError(`Unknown destination airport "${to}"`);
  if (origin.code === dest.code) return jsonError("Origin and destination must be different");
  if (!isValidISODate(date)) return jsonError("Date must be YYYY-MM-DD");
  if (date < todayISO()) return jsonError("That date is in the past");

  const flights = generateFlights({ from, to, date, cabin });
  return Response.json({
    query: { from, to, date, pax, cabin },
    origin,
    destination: dest,
    flights,
    badges: computeBadges(flights),
    calendar: priceCalendar(from, to, date, cabin).map((d) => ({
      ...d,
      // no fares for days in the past
      minPrice: d.date < todayISO() ? null : d.minPrice,
    })),
  });
}
