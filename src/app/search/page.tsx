import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SearchWidget } from "@/components/search/SearchWidget";
import { SearchResults, type SearchQuery } from "@/components/search/SearchResults";
import { getAirport } from "@/lib/data/airports";
import { addDays, CABINS, isValidISODate, todayISO, type Cabin } from "@/lib/format";

export const metadata: Metadata = { title: "Flight results" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function SearchPage(props: PageProps<"/search">) {
  const sp = await props.searchParams;
  const from = (first(sp.from) ?? "").toUpperCase();
  const to = (first(sp.to) ?? "").toUpperCase();
  if (!getAirport(from) || !getAirport(to)) redirect("/");

  const rawDate = first(sp.date);
  const date = isValidISODate(rawDate) && rawDate >= todayISO() ? rawDate : addDays(todayISO(), 1);
  const cabinRaw = first(sp.cabin) ?? "economy";
  const cabin: Cabin = CABINS.some((c) => c.value === cabinRaw) ? (cabinRaw as Cabin) : "economy";
  const pax = Math.min(9, Math.max(1, Number(first(sp.pax)) || 1));
  const maxPrice = Number(first(sp.maxPrice)) || undefined;

  const query: SearchQuery = {
    from,
    to,
    date,
    pax,
    cabin,
    maxPrice,
    time: first(sp.time),
    stops: first(sp.stops),
    sort: first(sp.sort),
    ai: first(sp.ai) === "1",
  };
  // Remount the results (and reset filters) whenever the search itself changes
  const key = [from, to, date, pax, cabin, maxPrice, query.time, query.stops, query.sort].join("|");

  return (
    <>
      <div className="bg-navy">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 [&_.label]:text-white/60">
          <SearchWidget key={key} compact initial={{ from, to, date, pax, cabin }} />
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <SearchResults key={key} query={query} />
      </div>
    </>
  );
}
