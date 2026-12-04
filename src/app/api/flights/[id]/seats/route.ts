import { getFlightById } from "@/lib/flights";
import { takenSeats } from "@/lib/bookings";
import { jsonError } from "@/lib/auth";

export async function GET(_req: Request, ctx: RouteContext<"/api/flights/[id]/seats">) {
  const { id } = await ctx.params;
  if (!getFlightById(id)) return jsonError("Flight not found", 404);
  return Response.json({ taken: [...takenSeats(id)] }, { headers: { "Cache-Control": "no-store" } });
}
