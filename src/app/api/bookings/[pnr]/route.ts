import { getSessionUser, jsonError } from "@/lib/auth";
import { getBookingByPnr } from "@/lib/bookings";

export async function GET(_req: Request, ctx: RouteContext<"/api/bookings/[pnr]">) {
  const user = await getSessionUser();
  if (!user) return jsonError("Please log in", 401);
  const { pnr } = await ctx.params;
  const booking = getBookingByPnr(user.id, pnr);
  if (!booking) return jsonError("Booking not found", 404);
  return Response.json({ booking }, { headers: { "Cache-Control": "no-store" } });
}
