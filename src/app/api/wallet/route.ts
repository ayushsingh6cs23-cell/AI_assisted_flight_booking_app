import { getSessionUser, jsonError } from "@/lib/auth";
import { apiErrorResponse, walletSummary } from "@/lib/bookings";

/** Balance, totals, monthly spend and the full ledger (each row mapped to its booking). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError("Please log in", 401);
  try {
    return Response.json(walletSummary(user.id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
