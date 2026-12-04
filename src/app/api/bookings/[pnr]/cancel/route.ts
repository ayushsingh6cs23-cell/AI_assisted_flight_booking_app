import { getSessionUser, jsonError } from "@/lib/auth";
import { apiErrorResponse, cancelBooking } from "@/lib/bookings";

/** Cancel a booking and refund the full amount to the wallet (atomic). */
export async function POST(_req: Request, ctx: RouteContext<"/api/bookings/[pnr]/cancel">) {
  const user = await getSessionUser();
  if (!user) return jsonError("Please log in", 401);
  const { pnr } = await ctx.params;
  try {
    return Response.json(cancelBooking(user.id, pnr));
  } catch (e) {
    return apiErrorResponse(e);
  }
}
