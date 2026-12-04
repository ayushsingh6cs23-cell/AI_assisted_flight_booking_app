import type { Metadata } from "next";
import { TrackClient } from "@/components/track/TrackClient";

export const metadata: Metadata = { title: "Track a flight" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** /track?pnr=XXXXXX  or  /track?flight=6E%202134[&date=YYYY-MM-DD] */
export default async function TrackPage(props: PageProps<"/track">) {
  const sp = await props.searchParams;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">Track a flight</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Live position, status and ETA by PNR or flight number.</p>
      <TrackClient initial={{ pnr: first(sp.pnr)?.toUpperCase(), flight: first(sp.flight), date: first(sp.date) }} />
    </div>
  );
}
