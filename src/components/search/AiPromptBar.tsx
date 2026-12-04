"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Sparkles } from "lucide-react";
import { parseIntent } from "@/lib/intent";
import { getAirport } from "@/lib/data/airports";
import { addDays, todayISO } from "@/lib/format";
import { buildSearchUrl } from "@/lib/urls";
import { openAgent } from "@/components/agent/agentStore";

const EXAMPLES = [
  "Goa this weekend under ₹5000",
  "Delhi to Mumbai next Friday morning under ₹6000",
  "Bengaluru to Kochi tomorrow, 2 adults, non-stop",
  "Cheapest flight from Mumbai to Dubai on 20 Dec",
];

/** Default origin when the prompt only names a destination. */
const HOME_AIRPORT = "DEL";

export function AiPromptBar() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [ph, setPh] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setPh((p) => (p + 1) % EXAMPLES.length), 3500);
    return () => clearInterval(t);
  }, []);

  /** Default: hand the prompt to the SkyMate agent panel. */
  function ask(prompt: string) {
    const q = prompt.trim();
    if (!q) return;
    setText("");
    openAgent(q);
  }

  /** Fallback: parse locally and jump straight to the results page. */
  function run(prompt: string) {
    const q = prompt.trim();
    if (!q) return;
    const intent = parseIntent(q);
    if (!intent.to && !intent.from) {
      toast.message("I couldn't spot a city in that", {
        description: "Try something like “Delhi to Goa tomorrow under ₹5000”.",
      });
      return;
    }
    if (!intent.to) {
      toast.message("Where would you like to go?", { description: `Try “from ${getAirport(intent.from)?.city} to Goa tomorrow”.` });
      return;
    }
    const to = intent.to;
    // Only a destination given: fly from the home airport (or Mumbai if home is the destination)
    const from = intent.from ?? (to === HOME_AIRPORT ? "BOM" : HOME_AIRPORT);
    const date = intent.date ?? addDays(todayISO(), 1);
    const bits = [
      `${getAirport(from)?.city} → ${getAirport(to)?.city}`,
      intent.dateLabel ?? "tomorrow",
      intent.maxPrice ? `under ₹${intent.maxPrice.toLocaleString("en-IN")}` : null,
      intent.timeOfDay,
    ].filter(Boolean);
    toast.success("Searching flights", { description: bits.join(" · ") });
    router.push(
      buildSearchUrl(
        { from, to, date, pax: intent.pax ?? 1, cabin: intent.cabin ?? "economy" },
        { maxPrice: intent.maxPrice, time: intent.timeOfDay, stops: intent.nonstop ? "0" : undefined, sort: intent.sort, ai: "1" }
      )
    );
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
        className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/95 p-2 pl-4 shadow-lift backdrop-blur focus-within:ring-4 focus-within:ring-sky/30"
      >
        <Sparkles className="h-5 w-5 shrink-0 text-sunset" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Ask SkyMate: “${EXAMPLES[ph]}”`}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-navy outline-none placeholder:text-muted sm:text-base"
          aria-label="Ask SkyMate in plain English"
        />
        <button type="submit" className="btn-primary h-11 shrink-0 px-4">
          <span className="hidden sm:inline">Ask SkyMate</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.slice(0, 3).map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              ask(ex);
            }}
            className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs text-white/90 transition hover:bg-white/20"
          >
            {ex}
          </button>
        ))}
        <button
          type="button"
          onClick={() => run(text || EXAMPLES[ph])}
          className="ml-auto px-1 py-1 text-xs text-white/70 underline-offset-2 hover:text-white hover:underline"
          title="Skip the assistant and open the results page"
        >
          or just search →
        </button>
      </div>
    </div>
  );
}
