/**
 * Rule-based travel intent parser (regex + keywords).
 * Works fully offline. Used by the landing prompt bar today and as the
 * AI agent's fallback later, so the demo works without an API key.
 */
import { AIRPORTS, type Airport } from "./data/airports";
import { addDays, toISODate, todayISO } from "./format";
import type { Cabin } from "./format";

export type TimeOfDay = "early" | "morning" | "afternoon" | "evening" | "night";

export type TravelIntent = {
  from?: string;
  to?: string;
  date?: string;
  dateLabel?: string;
  maxPrice?: number;
  timeOfDay?: TimeOfDay;
  pax?: number;
  cabin?: Cabin;
  nonstop?: boolean;
  sort?: "cheapest" | "fastest" | "earliest";
};

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WEEKDAY_SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

/** All the ways each airport can be named, longest first so "new delhi" beats "delhi". */
const CITY_TERMS: Array<{ term: string; airport: Airport }> = AIRPORTS.flatMap((a) =>
  [a.city.toLowerCase(), a.code.toLowerCase(), ...(a.aliases ?? [])].map((term) => ({ term, airport: a }))
).sort((x, y) => y.term.length - x.term.length);

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Find city mentions with their position in the text. */
function findCities(text: string) {
  const found: Array<{ code: string; index: number; end: number }> = [];
  const taken: Array<[number, number]> = [];
  for (const { term, airport } of CITY_TERMS) {
    // 3-letter codes only count when written in caps in the original, or as a whole word for cities
    const re = new RegExp(`\\b${escapeRe(term)}\\b`, "gi");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const start = m.index;
      const end = start + m[0].length;
      if (term.length === 3 && term === airport.code.toLowerCase() && m[0] !== airport.code) continue;
      if (taken.some(([s, e]) => start < e && end > s)) continue;
      taken.push([start, end]);
      found.push({ code: airport.code, index: start, end });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function nextWeekday(target: number, base: Date, forceNextWeek: boolean) {
  const d = new Date(base);
  let diff = (target - d.getDay() + 7) % 7;
  if (diff === 0) diff = 7; // "friday" said on a friday means next friday
  if (forceNextWeek && diff < 7) {
    // "next friday": if friday is still this week (within 6 days) people
    // usually mean that friday; keep it, unless it is tomorrow/today.
    if (diff <= 1) diff += 7;
  }
  d.setDate(d.getDate() + diff);
  return toISODate(d);
}

export function parseDate(text: string, now = new Date()): { date: string; label: string } | undefined {
  const t = text.toLowerCase();
  const today = toISODate(now);
  if (/\bday after tomorrow\b/.test(t)) return { date: addDays(today, 2), label: "day after tomorrow" };
  if (/\b(tomorrow|tmrw|tmr)\b/.test(t)) return { date: addDays(today, 1), label: "tomorrow" };
  if (/\b(today|tonight)\b/.test(t)) return { date: today, label: "today" };
  if (/\b(this|coming)? ?weekend\b/.test(t)) {
    const sat = nextWeekday(6, now, false);
    return { date: now.getDay() === 6 ? today : sat, label: "this weekend" };
  }
  if (/\bnext week\b/.test(t)) return { date: nextWeekday(1, now, true), label: "next week (Monday)" };
  const inDays = /\bin (\d{1,2}) days?\b/.exec(t);
  if (inDays) return { date: addDays(today, Number(inDays[1])), label: `in ${inDays[1]} days` };

  for (let i = 0; i < 7; i++) {
    const re = new RegExp(`\\b(next|this|coming)?\\s*(${WEEKDAYS[i]}|${WEEKDAY_SHORT[i]})\\b`);
    const m = re.exec(t);
    if (m) {
      const date = nextWeekday(i, now, m[1] === "next");
      return { date, label: `${m[1] ? m[1] + " " : ""}${WEEKDAYS[i]}` };
    }
  }

  // "15 dec", "15th december", "dec 15"
  const monthRe = MONTHS.join("|");
  const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s*)?(${monthRe})[a-z]*\\b`).exec(t);
  const md = new RegExp(`\\b(${monthRe})[a-z]*\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b`).exec(t);
  let day: number | undefined;
  let month: number | undefined;
  if (dm) {
    day = Number(dm[1]);
    month = MONTHS.indexOf(dm[2]);
  } else if (md) {
    day = Number(md[2]);
    month = MONTHS.indexOf(md[1]);
  } else {
    // 15/12 or 15-12(-2026)
    const num = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(t);
    if (num) {
      day = Number(num[1]);
      month = Number(num[2]) - 1;
    }
  }
  if (day && month !== undefined && month >= 0 && month < 12 && day <= 31) {
    let d = new Date(now.getFullYear(), month, day);
    if (toISODate(d) < today) d = new Date(now.getFullYear() + 1, month, day);
    return { date: toISODate(d), label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) };
  }
  return undefined;
}

export function parseBudget(text: string): number | undefined {
  const t = text.toLowerCase().replace(/,/g, "");
  const m =
    /(?:under|below|less than|within|upto|up to|max(?:imum)?|budget(?: of| is)?|cheaper than|<)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|lakh|l)?\b/.exec(t) ??
    /(?:rs\.?|inr|₹)\s*(\d+(?:\.\d+)?)\s*(k|thousand|lakh|l)?\b/.exec(t);
  if (!m) return undefined;
  let n = Number(m[1]);
  const unit = m[2];
  if (unit === "k" || unit === "thousand") n *= 1000;
  if (unit === "lakh" || unit === "l") n *= 100000;
  return n >= 500 ? Math.round(n) : undefined;
}

export function parseTimeOfDay(text: string): TimeOfDay | undefined {
  const t = text.toLowerCase();
  if (/\b(early morning|red[- ]?eye|before 6)\b/.test(t)) return "early";
  if (/\bmorning\b|\bam flight\b/.test(t)) return "morning";
  if (/\b(afternoon|noon|midday)\b/.test(t)) return "afternoon";
  if (/\bevening\b/.test(t)) return "evening";
  if (/\b(night|late)\b/.test(t)) return "night";
  return undefined;
}

export function parsePax(text: string): number | undefined {
  const t = text.toLowerCase();
  const m = /\b(\d|one|two|three|four|five|six|seven|eight|nine)\s*(?:people|persons?|pax|adults?|passengers?|travell?ers?|tickets?|of us)\b/.exec(t) ?? /\bfor (\d|two|three|four|five|six)\b/.exec(t);
  if (m) {
    const n = NUMBER_WORDS[m[1]] ?? Number(m[1]);
    if (n >= 1 && n <= 9) return n;
  }
  if (/\b(me and my (wife|husband|partner|friend|mom|dad|mother|father|brother|sister)|couple|both of us|with my (wife|husband|partner))\b/.test(t)) return 2;
  return undefined;
}

export function parseCabin(text: string): Cabin | undefined {
  const t = text.toLowerCase();
  if (/\bpremium economy\b/.test(t)) return "premium";
  if (/\bbusiness( class)?\b/.test(t)) return "business";
  if (/\bfirst class\b/.test(t)) return "first";
  if (/\beconomy\b/.test(t)) return "economy";
  return undefined;
}

export function parseIntent(text: string, now = new Date()): TravelIntent {
  const intent: TravelIntent = {};
  const cities = findCities(text);
  const lower = text.toLowerCase();

  // explicit "from X" / "to Y" markers win over word order
  for (const c of cities) {
    const before = lower.slice(Math.max(0, c.index - 8), c.index);
    if (/\b(from|leaving|ex)\s+$/.test(before)) intent.from ??= c.code;
    else if (/\b(to|for|into|towards|reach|visit|in)\s+$/.test(before)) intent.to ??= c.code;
  }
  const rest = cities.filter((c) => c.code !== intent.from && c.code !== intent.to);
  if (!intent.from && !intent.to && rest.length >= 2) {
    intent.from = rest[0].code;
    intent.to = rest[1].code;
  } else if (!intent.to && rest.length) {
    intent.to = rest[rest.length - 1].code;
  } else if (!intent.from && rest.length) {
    intent.from = rest[0].code;
  }
  if (intent.from && intent.from === intent.to) delete intent.to;

  const d = parseDate(text, now);
  if (d) {
    intent.date = d.date < todayISO() ? todayISO() : d.date;
    intent.dateLabel = d.label;
  }
  intent.maxPrice = parseBudget(text);
  intent.timeOfDay = parseTimeOfDay(text);
  intent.pax = parsePax(text);
  intent.cabin = parseCabin(text);
  if (/\b(non[- ]?stop|direct)\b/.test(lower)) intent.nonstop = true;
  if (/\b(cheapest|lowest|cheap)\b/.test(lower)) intent.sort = "cheapest";
  else if (/\b(fastest|quickest|shortest)\b/.test(lower)) intent.sort = "fastest";
  else if (/\bearliest\b/.test(lower)) intent.sort = "earliest";
  return intent;
}

export const TIME_BUCKETS: Record<TimeOfDay, { label: string; from: number; to: number }> = {
  early: { label: "Early morning (00–06)", from: 0, to: 360 },
  morning: { label: "Morning (06–12)", from: 360, to: 720 },
  afternoon: { label: "Afternoon (12–18)", from: 720, to: 1080 },
  evening: { label: "Evening (18–21)", from: 1080, to: 1260 },
  night: { label: "Night (21–24)", from: 1260, to: 1440 },
};

// ---------- fuzzy city resolution (used by the agent's tools) ----------
function levenshtein(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/**
 * "bombay" → BOM, "Bengaluru" → BLR, "calcutta" → CCU, "goa" → GOI, "DEL" → DEL,
 * small typos ("banglore", "mumbay") too. Returns undefined when nothing is close.
 */
export function resolveCity(input: string | null | undefined): Airport | undefined {
  const q = (input ?? "").trim().toLowerCase().replace(/\(.*?\)/g, "").replace(/\b(airport|international|city)\b/g, "").trim();
  if (!q) return undefined;
  const exact = AIRPORTS.find((a) => a.code.toLowerCase() === q || a.city.toLowerCase() === q || a.aliases?.includes(q) || a.name.toLowerCase() === q);
  if (exact) return exact;
  const contained = CITY_TERMS.find(({ term }) => term.length > 3 && (q.includes(term) || (q.length > 3 && term.startsWith(q))));
  if (contained) return contained.airport;
  if (q.length < 4) return undefined;
  let best: { airport: Airport; d: number } | undefined;
  for (const { term, airport } of CITY_TERMS) {
    if (term.length < 4) continue;
    const d = levenshtein(q, term);
    if (d <= (q.length >= 7 ? 2 : 1) && (!best || d < best.d)) best = { airport, d };
  }
  return best?.airport;
}

/** The word(s) after "to" in a sentence, e.g. "fly me to Narnia" → "narnia" (for friendly errors). */
export function mentionedDestination(text: string) {
  const m = /\b(?:to|for|visit)\s+([a-z][a-z .'-]{2,30}?)(?=\s+(?:on|this|next|tomorrow|today|under|below|for|in|at|by|with)\b|[,.!?]|$)/i.exec(text);
  return m?.[1]?.trim();
}
