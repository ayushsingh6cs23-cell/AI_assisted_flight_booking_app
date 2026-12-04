/**
 * Agent orchestrator: Gemini function-calling loop (max 5 tool rounds) with a
 * rule-based fallback that calls the same tools.
 *
 * Quota care: no SDK retry loop (attempts: 1), one manual retry on a 5xx only,
 * never on a 429; last 10 turns of history; compact tool results.
 * After a 429 we stay offline for 60s. The API key is never logged.
 */
import { ApiError as GenAIError, GoogleGenAI, type Content, type FunctionDeclaration } from "@google/genai";
import type { UserRow } from "../db";
import { todayISO } from "../format";
import { getFlightById } from "../flights";
import { listTravellers, travellerDTO } from "../bookings";
import { offlineBrain } from "./offline";
import { runTool, TOOL_DECLARATIONS, defaultOrigin, type ToolCtx } from "./tools";
import type { AgentResponse, AgentState, ChatTurn } from "./types";

const MAX_ROUNDS = 5;
const TIMEOUT_MS = 12_000;
const COOLDOWN_MS = 60_000;

type Mem = { client?: GoogleGenAI; model?: string; resolved?: boolean; offlineUntil: number };
const g = globalThis as unknown as { __skymateAgent?: Mem };
const mem: Mem = (g.__skymateAgent ??= { offlineUntil: 0 });

function client() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  mem.client ??= new GoogleGenAI({ apiKey: key });
  return mem.client;
}
const configuredModel = () => process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
const forceOffline = () => /^(1|true|yes)$/i.test(process.env.AGENT_FORCE_OFFLINE ?? "");

/** Never let the key reach the logs. */
const redact = (m: string) => {
  const k = process.env.GEMINI_API_KEY?.trim();
  return (k ? m.split(k).join("***") : m).replace(/key=[w-]+/gi, "key=***");
};
const statusOf = (e: unknown) => (e instanceof GenAIError ? e.status : (e as { status?: number })?.status ?? 0);
const isModelMissing = (e: unknown) =>
  statusOf(e) === 404 || /not found|not supported for generatecontent|is not supported|unknown model|invalid model/i.test(String((e as Error)?.message ?? ""));
const isTimeout = (e: unknown) => /abort|timed? ?out/i.test(String((e as Error)?.name ?? "") + String((e as Error)?.message ?? ""));

/** Pick the newest text "flash" model (prefer flash-lite) from models.list(); cached. */
async function discoverModel(ai: GoogleGenAI): Promise<string | null> {
  const names: string[] = [];
  const pager = await ai.models.list({ config: { pageSize: 200 } });
  for await (const m of pager) {
    const name = (m.name ?? "").replace(/^models\//, "");
    const actions = m.supportedActions ?? [];
    if (!name.includes("flash")) continue;
    if (/live|tts|image|audio|transcribe|omni|embedding|native|thinking-exp|robotics|computer/i.test(name)) continue;
    if (actions.length && !actions.includes("generateContent")) continue;
    names.push(name);
  }
  const version = (n: string) => Number(/gemini-(\d+(?:\.\d+)?)/.exec(n)?.[1] ?? 0);
  names.sort(
    (a, b) =>
      Number(b.includes("flash-lite")) - Number(a.includes("flash-lite")) ||
      version(b) - version(a) ||
      Number(/preview|exp/.test(a)) - Number(/preview|exp/.test(b)) ||
      a.length - b.length
  );
  console.info(`[agent] models.list(): ${names.length} flash text models (${names.slice(0, 4).join(", ")}); picked ${names[0] ?? "none"}`);
  return names[0] ?? null;
}

function systemPrompt(user: UserRow, state: AgentState) {
  const now = new Date();
  const travellers = listTravellers(user.id).map(travellerDTO);
  const shown = (state.shownFlightIds ?? [])
    .map((id, i) => {
      const f = getFlightById(id);
      return f ? `${i + 1}. id=${f.id} ${f.airlineName} ${f.flightNumber} ${f.from}→${f.to} ${f.date} ${f.departTime} ₹${f.price}` : null;
    })
    .filter(Boolean);
  return [
    `You are SkyMate, a friendly, concise flight assistant for Indian travellers inside the SkyMate booking app.`,
    `Today is ${now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} (${todayISO()}). The user is ${user.name}.`,
    `Prices are in INR; write them like ₹5,499 (en-IN grouping).`,
    `Reply in 1–3 short sentences: the app renders cards with all the details, so never list flights, fares or transactions in text. Use **bold** sparingly.`,
    `Always use tools for facts; never invent flights, prices, PNRs or balances. Resolve dates like "this Friday" to YYYY-MM-DD yourself.`,
    `If the destination is missing, ask ONE short question. Default origin: ${defaultOrigin(user.id)} (the user's last booking city) unless they name one.`,
    `"me"/"myself" means traveller #1 (${travellers[0]?.firstName ?? "the user"}). Saved travellers: ${travellers.map((t, i) => `#${i + 1} ${t.firstName} ${t.lastName} (id ${t.id})`).join(", ")}.`,
    `To book: call start_booking (it opens the form and auto-fills it), then prepare_payment. You can NEVER charge or cancel yourself: the user taps Confirm & Pay / Confirm cancellation on the card. Say "Filling details for <names>…" when booking.`,
    `For cancellations call prepare_cancel; for tracking call track_flight (empty query = their next flight).`,
    `If a city has no airport (e.g. a fictional place), say so kindly and suggest real destinations.`,
    shown.length ? `Flights currently shown to the user (1st, 2nd, 3rd):\n${shown.join("\n")}` : `No flights are shown yet.`,
    state.lastPnr ? `The booking being discussed: PNR ${state.lastPnr}.` : ``,
  ]
    .filter(Boolean)
    .join("\n");
}

async function generate(ai: GoogleGenAI, model: string, contents: Content[], system: string) {
  const call = () =>
    ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: system,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS as FunctionDeclaration[] }],
        temperature: 0.3,
        maxOutputTokens: 600,
        httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 1 } },
      },
    });
  try {
    return await call();
  } catch (e) {
    if (statusOf(e) >= 500 && statusOf(e) < 600) return await call(); // one retry, 5xx only
    throw e;
  }
}

async function geminiBrain(message: string, history: ChatTurn[], ctx: ToolCtx): Promise<{ text: string; model: string }> {
  const ai = client()!;
  let model = mem.model ?? configuredModel();
  const contents: Content[] = history.slice(-10).map((h) => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.text.slice(0, 600) }] }));
  contents.push({ role: "user", parts: [{ text: message }] });
  const system = systemPrompt(ctx.user, ctx.state);
  const called: string[] = [];

  for (let round = 0; round <= MAX_ROUNDS; round++) {
    let res;
    try {
      res = await generate(ai, model, contents, system);
    } catch (e) {
      if (isModelMissing(e) && !mem.resolved) {
        mem.resolved = true;
        console.warn(`[agent] model "${model}" unavailable (${statusOf(e) || "error"}); looking for a flash model`);
        const picked = await discoverModel(ai);
        if (!picked) throw e;
        mem.model = model = picked;
        res = await generate(ai, model, contents, system);
      } else throw e;
    }
    if (!mem.model) {
      mem.model = model;
      console.info(`[agent] using Gemini model ${model}`);
    }
    const calls = res.functionCalls ?? [];
    const content = res.candidates?.[0]?.content;
    if (!calls.length || round === MAX_ROUNDS) {
      let text = (res.text ?? "").trim();
      // reliability: a started booking always gets its confirmation card
      if (called.includes("start_booking") && !ctx.cards.some((c) => c.type === "confirm_payment")) runTool("prepare_payment", {}, ctx);
      if (!text) text = ctx.cards.length ? "Here you go." : "Sorry, I couldn't work that out. Could you rephrase?";
      return { text, model };
    }
    if (content) contents.push(content);
    const parts = calls.map((c) => {
      called.push(c.name ?? "");
      const result = runTool(c.name ?? "", (c.args ?? {}) as Record<string, unknown>, ctx);
      return { functionResponse: { id: c.id, name: c.name, response: { result } } };
    });
    contents.push({ role: "user", parts });
  }
  return { text: "Here you go.", model };
}

export async function runAgent(input: { user: UserRow; message: string; history: ChatTurn[]; state: AgentState }): Promise<AgentResponse> {
  const freshCtx = (): ToolCtx => ({ user: input.user, state: structuredClone(input.state ?? {}), cards: [], actions: [] });
  const ai = client();
  const canTryGemini = ai && !forceOffline() && Date.now() >= mem.offlineUntil;

  if (canTryGemini) {
    const ctx = freshCtx();
    try {
      const { text, model } = await geminiBrain(input.message, input.history, ctx);
      return { text, cards: ctx.cards, actions: ctx.actions, mode: "gemini", model, state: ctx.state };
    } catch (e) {
      const status = statusOf(e);
      if (status === 429) mem.offlineUntil = Date.now() + COOLDOWN_MS;
      console.warn(`[agent] Gemini failed (${status || (isTimeout(e) ? "timeout" : "error")}): ${redact(String((e as Error)?.message ?? e)).slice(0, 160)}; using offline brain`);
      // tools are side-effect free, so a clean re-run offline is safe
    }
  }
  const ctx = freshCtx();
  const text = offlineBrain(input.message, ctx);
  return { text, cards: ctx.cards, actions: ctx.actions, mode: "offline", state: ctx.state };
}
