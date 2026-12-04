/**
 * Offline brain: rule-based intent routing on top of parseIntent. It calls the
 * SAME tools as the Gemini brain, so cards and actions are identical. Used when
 * there's no API key, Gemini errors, a 429, a timeout, or AGENT_FORCE_OFFLINE.
 */
import { getAirport } from "../data/airports";
import { getFlightById } from "../flights";
import { inr } from "../format";
import { mentionedDestination, parseIntent } from "../intent";
import { listTravellers, travellerDTO } from "../bookings";
import { FLIGHT_NO_RE } from "../tracking";
import { defaultOrigin, runTool, type ToolCtx } from "./tools";

const HELP =
  "I can **search flights**, **book** them with your saved travellers, **pay from your wallet**, **track** flights and **cancel** bookings. Try:\n- Cheapest flight Delhi to Goa this Friday\n- Book the first one for me and Priya\n- What's my wallet balance?\n- Track my upcoming flight";

const has = (t: string, re: RegExp) => re.test(t);

/** Traveller names mentioned in the text ("for me and Priya"); [] = default (the user). */
function travellersIn(ctx: ToolCtx, text: string): string[] {
  const t = text.toLowerCase();
  const all = listTravellers(ctx.user.id).map(travellerDTO);
  const out: string[] = [];
  if (/\b(me|myself)\b/.test(t)) out.push(all.find((x) => x.isPrimary)?.id ?? all[0]?.id);
  for (const x of all) if (new RegExp(`\\b${x.firstName.toLowerCase()}\\b`).test(t) && !out.includes(x.id)) out.push(x.id);
  if (/\b(both of us|both|us two|the two of us|all of us|everyone)\b/.test(t)) for (const x of all.slice(0, 2)) if (!out.includes(x.id)) out.push(x.id);
  return out.filter(Boolean);
}

/** "the second one", "cheapest", "option 3", "book flight <id>" → selector for start_booking. */
function flightSelector(text: string): string | null {
  const id = /\b([A-Z]{3}-[A-Z]{3}-\d{8}-[EPBF]-\d+)\b/.exec(text);
  if (id) return id[1];
  const t = text.toLowerCase();
  const ord = /\b(first|1st|second|2nd|third|3rd|option\s*[123]|number\s*[123]|#\s*[123])\b/.exec(t) ?? /\b(?:book|pick|select|take|choose)\s+(?:the\s+)?([123])\b/.exec(t);
  if (ord) {
    const w = ord[1];
    return /first|1/.test(w) ? "1" : /second|2/.test(w) ? "2" : "3";
  }
  if (/\b(cheapest|cheaper|lowest|cheap one)\b/.test(t)) return "cheapest";
  if (/\b(fastest|quickest|faster|shortest)\b/.test(t)) return "fastest";
  if (/\b(that one|this one|it)\b/.test(t)) return "1";
  return null;
}

export function offlineBrain(message: string, ctx: ToolCtx): string {
  const text = message.trim();
  const t = text.toLowerCase();
  const name = ctx.user.name.split(" ")[0];

  // ----- greetings / help -----
  if (/^(hi|hello|hey|namaste|hola|yo|good (morning|afternoon|evening))\b[!. ]*$/i.test(text)) return `Hi ${name}! Where would you like to fly? ${HELP.split(". Try:")[0]}.`;
  if (has(t, /^(help|what can you do|\?|how does this work)/)) return HELP;
  if (has(t, /^(thanks|thank you|thx|great|awesome|cool|ok|okay)\b/)) return "Happy to help! Anything else? I can track a flight or check your wallet.";

  // ----- wallet -----
  if (has(t, /\b(wallet|balance|how much (money|do i have)|cashback|transactions?|add money|top ?up)\b/) && !has(t, /\bbook\b/)) {
    const r = runTool("get_wallet", {}, ctx);
    if (has(t, /\b(add money|top ?up)\b/)) {
      const amt = Number((/(\d[\d,]*)/.exec(t)?.[1] ?? "1000").replace(/,/g, ""));
      ctx.actions.push({ type: "openAddMoney", amount: Math.min(100000, Math.max(100, amt)) });
      return `Opening the wallet top-up for ${inr(Math.min(100000, Math.max(100, amt)))}. Your balance is ${inr(r.balance as number)}.`;
    }
    return `Your wallet balance is **${inr(r.balance as number)}**. Here are your latest transactions.`;
  }

  // ----- cancel -----
  if (has(t, /\b(cancel|refund)\b/)) {
    const pnr = /\b([A-Z0-9]{6})\b/.exec(text.toUpperCase().replace(/\bCANCEL\b|\bREFUND\b|\bBOOKING\b|\bFLIGHT\b/g, ""))?.[1];
    const r = runTool("prepare_cancel", { pnr: pnr && /\d/.test(pnr) ? pnr : "last" }, ctx);
    if (r.error) return String(r.error);
    return `Cancelling **${r.pnr}** (${r.route}) refunds **${inr(r.refund as number)}** to your wallet${(r.cashbackReversal as number) > 0 ? ` and reverses the ${inr(r.cashbackReversal as number)} cashback` : ""}. Confirm below.`;
  }

  // ----- tracking -----
  if (has(t, /\b(track|status|where is|where's|is my flight|on time|delayed|eta|landed)\b/)) {
    const up = text.toUpperCase();
    const fno = /\b([A-Z0-9]{2})\s?(\d{2,4})\b/.exec(up);
    const pnr = /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])([A-Z0-9]{6})\b/.exec(up)?.[1];
    const query = pnr && !FLIGHT_NO_RE.test(pnr) ? pnr : fno ? `${fno[1]} ${fno[2]}` : pnr ?? "";
    const r = runTool("track_flight", { query }, ctx);
    if (r.error) return String(r.error);
    return r.status === "Cancelled"
      ? `${r.flight} (PNR ${r.pnr}) was cancelled, so there's nothing to track.`
      : `**${r.flight}** is **${r.status}**: ${r.detail}${(r.delayMinutes as number) > 0 ? ` (running ${r.delayMinutes} min late)` : ""}. ETA ${r.eta}.`;
  }

  // ----- trips -----
  if (has(t, /\b(my (trips|bookings|flights|tickets)|show (my )?(trips|bookings)|upcoming (trips|flights)|past trips|list bookings)\b/)) {
    const r = runTool("list_bookings", {}, ctx);
    const n = (r.bookings as unknown[]).length;
    return n ? `Here are your trips. Tap one to open the boarding pass.` : "You don't have any bookings yet. Where would you like to go?";
  }

  // ----- travellers -----
  if (has(t, /\b(saved travell?ers|my travell?ers|who can i book for)\b/)) {
    const r = runTool("get_saved_travellers", {}, ctx);
    return `Your saved travellers: ${(r.travellers as Array<{ name: string }>).map((x) => `**${x.name}**`).join(", ")}.`;
  }

  // ----- pay / confirm the current draft -----
  if (ctx.state.draft && has(t, /\b(pay|confirm|checkout|proceed|go ahead|yes)\b/) && !has(t, /\b(to|from)\s+[a-z]/)) {
    const r = runTool("prepare_payment", {}, ctx);
    if (r.error) return String(r.error);
    return (r.shortfall as number) > 0
      ? `The total is ${inr(r.total as number)} but your wallet has ${inr(r.walletBalance as number)}. You're **${inr(r.shortfall as number)} short**; add money below.`
      : `Total **${inr(r.total as number)}**. Tap **Confirm & Pay** to pay from your wallet.`;
  }

  // ----- booking a shown flight -----
  const intent = parseIntent(text);
  const sel = flightSelector(text);
  const wantsBook = has(t, /\b(book|reserve|select|pick|choose|take|go with|i'?ll take)\b/);
  const hasShown = (ctx.state.shownFlightIds?.length ?? 0) > 0 || !!sel?.includes("-");
  if (wantsBook && hasShown && (!intent.to || !!sel?.includes("-")) && (sel || has(t, /\bfor\b/))) {
    const travellerIds = travellersIn(ctx, text);
    const r = runTool("start_booking", { flightId: sel ?? "1", travellerIds }, ctx);
    if (r.error) return String(r.error);
    const p = runTool("prepare_payment", {}, ctx);
    const f = r.flight as { airline: string; flightNumber: string; depart: string };
    const names = (r.fillingFor as string[]).join(" and ");
    const extra = r.unknownTravellers ? ` (I couldn't find ${(r.unknownTravellers as string[]).join(", ")} in your saved travellers.)` : "";
    const pass = (r.passportsMissing as string[] | undefined)?.length ? ` Add a passport number for ${(r.passportsMissing as string[]).join(", ")} on the form.` : "";
    const short = (p.shortfall as number) > 0 ? ` You're **${inr(p.shortfall as number)} short** in your wallet; add money below.` : " Review the details, then tap **Confirm & Pay**.";
    return `Great choice: ${f.airline} ${f.flightNumber}. Filling details for **${names}**…${extra}${pass}${short}`;
  }

  // ----- search -----
  const pending = ctx.state.pending;
  const place = mentionedDestination(text);
  if (intent.to || intent.from || (pending && !place)) {
    const from = intent.from ?? pending?.from;
    const merged = {
      date: intent.date ?? pending?.date,
      pax: intent.pax ?? (travellersIn(ctx, text).length > 1 ? travellersIn(ctx, text).length : pending?.pax),
      cabin: intent.cabin ?? pending?.cabin,
      maxPrice: intent.maxPrice ?? pending?.maxPrice,
      timeOfDay: intent.timeOfDay ?? pending?.timeOfDay,
      nonStopOnly: intent.nonstop ?? pending?.nonStopOnly,
    };
    if (!intent.to) {
      // destination missing: ask ONE short question and remember the rest
      ctx.state.pending = { from, ...merged };
      return `Where would you like to fly${from ? ` from ${getAirport(from)?.city}` : ""}?`;
    }
    const r = runTool(
      "search_flights",
      {
        from: from ?? (intent.to === defaultOrigin(ctx.user.id) ? "BOM" : undefined),
        to: intent.to,
        date: merged.date,
        passengers: merged.pax,
        cabin: merged.cabin,
        maxPrice: merged.maxPrice,
        timeOfDay: merged.timeOfDay,
        nonStopOnly: merged.nonStopOnly,
      },
      ctx
    );
    if (r.error) return String(r.error);
    if (!(r.totalMatches as number)) return `No seats left on ${r.route} that day. Want me to try another date?`;
    const opts = r.options as Array<{ airline: string; pricePerPerson: number; depart: string }>;
    const cheapest = opts.reduce((a, b) => (b.pricePerPerson < a.pricePerPerson ? b : a));
    const bookHint = wantsBook ? " Say **book the first one** (or tap Select) and I'll fill in the details." : " Tap **Select** or say **book the cheapest**.";
    return `${r.relaxed ? `${r.relaxed} ` : ""}Found ${r.totalMatches} flights for ${r.route}; the cheapest is ${cheapest.airline} at **${inr(cheapest.pricePerPerson)}** (${cheapest.depart.slice(11)}).${bookHint}`;
  }

  // ----- unknown place / anything else -----
  if (place && (pending || has(t, /\b(fly|flight|flights|go|travel|trip|book|ticket)\b/))) {
    ctx.state.pending = { date: intent.date, maxPrice: intent.maxPrice, timeOfDay: intent.timeOfDay };
    return `I couldn't find an airport for **${place.replace(/\b\w/g, (c) => c.toUpperCase())}**. I fly to 35 cities, such as Goa, Mumbai, Bengaluru, Dubai and Singapore. Where would you like to go?`;
  }
  if (sel && ctx.state.shownFlightIds?.length) {
    const f = getFlightById(ctx.state.shownFlightIds[0]);
    return f ? `Say **book the ${sel === "cheapest" ? "cheapest" : "first"} one for me** and I'll start the booking.` : HELP;
  }
  if (has(t, /\b(fly|flight|flights|trip|travel|ticket|holiday|vacation)\b/)) {
    ctx.state.pending = { date: intent.date, maxPrice: intent.maxPrice, timeOfDay: intent.timeOfDay, pax: intent.pax };
    return "Sure! Where would you like to fly, and from which city?";
  }
  return `Sorry, I didn't catch that. ${HELP}`;
}
