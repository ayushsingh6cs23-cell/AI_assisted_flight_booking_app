const inrFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** ₹12,34,567 */
export function inr(n: number) {
  return inrFmt.format(Math.round(n));
}

export function num(n: number) {
  return new Intl.NumberFormat("en-IN").format(n);
}

export function durationLabel(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

const pad = (n: number) => n.toString().padStart(2, "0");

/** Local date as YYYY-MM-DD (no timezone shifting). */
export function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(iso: string, days: number) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function todayISO() {
  return toISODate(new Date());
}

export function isValidISODate(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseISODate(s).getTime());
}

/** "Fri, 11 Dec" */
export function prettyDate(iso: string, opts: Intl.DateTimeFormatOptions = {}) {
  return parseISODate(iso).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...opts,
  });
}

export function minutesToHHMM(totalMin: number) {
  const m = ((totalMin % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export const CABINS = [
  { value: "economy", label: "Economy" },
  { value: "premium", label: "Premium Economy" },
  { value: "business", label: "Business" },
  { value: "first", label: "First" },
] as const;
export type Cabin = (typeof CABINS)[number]["value"];

export function cabinLabel(c: string) {
  return CABINS.find((x) => x.value === c)?.label ?? "Economy";
}
