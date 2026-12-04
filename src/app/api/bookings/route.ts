import { getSessionUserRow, jsonError } from "@/lib/auth";
import { apiErrorResponse, createBooking, listBookings } from "@/lib/bookings";

export async function GET() {
  const user = await getSessionUserRow();
  if (!user) return jsonError("Please log in", 401);
  return Response.json({ bookings: listBookings(user.id) }, { headers: { "Cache-Control": "no-store" } });
}

/** Create a booking and pay from the wallet (atomic). Price is computed server-side. */
export async function POST(req: Request) {
  const user = await getSessionUserRow();
  if (!user) return jsonError("Please log in to book", 401);
  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Invalid request body");
  try {
    const result = createBooking(user, body);
    return Response.json(result, { status: 201 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
