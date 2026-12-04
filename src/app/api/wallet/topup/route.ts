import { getSessionUser, jsonError } from "@/lib/auth";
import { apiErrorResponse, topUpWallet } from "@/lib/bookings";

const METHODS: Record<string, string> = { UPI: "UPI", CARD: "Card", NETBANKING: "Net banking" };

/** Mock payment gateway: add money to the wallet. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Please log in", 401);
  const body = await req.json().catch(() => null);
  const amount = Math.round(Number(body?.amount));
  const method = String(body?.method ?? "UPI").toUpperCase();
  if (!METHODS[method]) return jsonError("Unsupported payment method");
  const detail = String(body?.detail ?? "").slice(0, 60);
  try {
    const r = topUpWallet(user.id, amount, method, `Added money via ${METHODS[method]}${detail ? ` (${detail})` : ""}`);
    return Response.json({ ok: true, balance: r.balanceAfter, transactionId: r.id }, { status: 201 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
