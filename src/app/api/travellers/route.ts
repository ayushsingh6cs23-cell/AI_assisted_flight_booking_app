import { getSessionUser, jsonError } from "@/lib/auth";
import { listTravellers, travellerDTO } from "@/lib/bookings";

/** Saved travellers of the signed-in user (primary traveller first). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError("Please log in", 401);
  return Response.json({ travellers: listTravellers(user.id).map(travellerDTO) });
}
