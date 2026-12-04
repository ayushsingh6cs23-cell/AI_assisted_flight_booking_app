import { getSessionUserRow, jsonError } from "@/lib/auth";
import { runAgent } from "@/lib/agent/run";
import type { AgentState, ChatTurn } from "@/lib/agent/types";

/** POST {message, history?, state?} → AgentResponse. Logged-in users only. */
export async function POST(req: Request) {
  const user = await getSessionUserRow();
  if (!user) return jsonError("Please log in to chat with SkyMate", 401);
  const body = (await req.json().catch(() => null)) as { message?: unknown; history?: unknown; state?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
  if (!message) return jsonError("Message is required");
  const history: ChatTurn[] = Array.isArray(body?.history)
    ? (body.history as ChatTurn[])
        .filter((h) => h && (h.role === "user" || h.role === "assistant") && typeof h.text === "string")
        .slice(-10)
        .map((h) => ({ role: h.role, text: h.text.slice(0, 600) }))
    : [];
  const s = (body?.state && typeof body.state === "object" ? body.state : {}) as AgentState;
  // only keep well-formed state; tools re-validate every id against the user's own data
  const state: AgentState = {
    lastSearch: s.lastSearch,
    shownFlightIds: Array.isArray(s.shownFlightIds) ? s.shownFlightIds.filter((x) => typeof x === "string").slice(0, 3) : undefined,
    draft: s.draft && typeof s.draft.flightId === "string" && Array.isArray(s.draft.travellerIds) ? { flightId: s.draft.flightId, travellerIds: s.draft.travellerIds.filter((x) => typeof x === "string").slice(0, 9) } : undefined,
    lastPnr: typeof s.lastPnr === "string" ? s.lastPnr.slice(0, 6).toUpperCase() : undefined,
    pending: s.pending && typeof s.pending === "object" ? s.pending : undefined,
  };
  try {
    return Response.json(await runAgent({ user, message, history, state }));
  } catch (e) {
    console.error("[agent] failed", e instanceof Error ? e.message : e);
    return jsonError("SkyMate hit a snag. Please try again.", 500);
  }
}
