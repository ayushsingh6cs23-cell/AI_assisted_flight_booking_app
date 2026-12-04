import type { Cabin } from "./format";

/** /search?from=DEL&to=BOM&date=...  (shared by server and client code) */
export function buildSearchUrl(
  v: { from: string; to: string; date: string; pax?: number; cabin?: Cabin },
  extra?: Record<string, string | number | undefined>
) {
  const p = new URLSearchParams({ from: v.from, to: v.to, date: v.date, pax: String(v.pax ?? 1), cabin: v.cabin ?? "economy" });
  for (const [k, val] of Object.entries(extra ?? {})) if (val !== undefined && val !== "") p.set(k, String(val));
  return `/search?${p.toString()}`;
}
