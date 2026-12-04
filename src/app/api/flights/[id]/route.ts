import { getFlightById } from "@/lib/flights";
import { getAirport } from "@/lib/data/airports";
import { jsonError } from "@/lib/auth";

export async function GET(_req: Request, ctx: RouteContext<"/api/flights/[id]">) {
  const { id } = await ctx.params;
  const flight = getFlightById(id);
  if (!flight) return jsonError("Flight not found", 404);
  return Response.json({ flight, origin: getAirport(flight.from), destination: getAirport(flight.to) });
}
