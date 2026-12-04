"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { ArrowLeftRight, CalendarDays, Search, Users } from "lucide-react";
import { AirportPicker } from "./AirportPicker";
import { addDays, CABINS, todayISO, type Cabin } from "@/lib/format";
import { buildSearchUrl } from "@/lib/urls";

export type SearchValues = { from: string; to: string; date: string; pax: number; cabin: Cabin };

export function SearchWidget({ initial, compact = false }: { initial?: Partial<SearchValues>; compact?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState<SearchValues>({
    from: initial?.from ?? "DEL",
    to: initial?.to ?? "BOM",
    date: initial?.date ?? addDays(todayISO(), 1),
    pax: initial?.pax ?? 1,
    cabin: initial?.cabin ?? "economy",
  });
  const set = <K extends keyof SearchValues>(k: K, val: SearchValues[K]) => setV((s) => ({ ...s, [k]: val }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.from || !v.to) return toast.error("Choose where you are flying from and to");
    if (v.from === v.to) return toast.error("Origin and destination can't be the same");
    if (v.date < todayISO()) return toast.error("Pick today or a future date");
    router.push(buildSearchUrl(v));
  }

  const fieldH = compact ? "h-11" : "h-14";

  return (
    <form
      onSubmit={submit}
      className={clsx(
        "grid gap-3",
        compact
          ? "grid-cols-2 md:grid-cols-[1fr_auto_1fr_150px_110px_150px_auto] md:items-end"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_170px_120px_170px] lg:items-end"
      )}
    >
      <div className={compact ? "col-span-2 md:col-span-1" : ""}>
        <AirportPicker label="From" kind="from" value={v.from} exclude={v.to} onChange={(c) => set("from", c)} compact={compact} />
      </div>
      <button
        type="button"
        onClick={() => setV((s) => ({ ...s, from: s.to, to: s.from }))}
        className={clsx(
          "hidden place-items-center self-end rounded-full border border-line bg-surface text-sky transition hover:rotate-180 hover:border-sky",
          compact ? "mb-1 h-9 w-9 md:grid" : "mb-2.5 h-9 w-9 lg:grid"
        )}
        aria-label="Swap origin and destination"
      >
        <ArrowLeftRight className="h-4 w-4" />
      </button>
      <div className={compact ? "col-span-2 md:col-span-1" : ""}>
        <AirportPicker label="To" kind="to" value={v.to} exclude={v.from} onChange={(c) => set("to", c)} compact={compact} />
      </div>
      <div className={compact ? "col-span-2 md:col-span-1" : ""}>
        <label className="label" htmlFor="sw-date">Departure</label>
        <div className={clsx("flex items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-sky focus-within:ring-2 focus-within:ring-sky/20", fieldH)}>
          <CalendarDays className="h-4.5 w-4.5 shrink-0 text-muted" />
          <input
            id="sw-date"
            type="date"
            min={todayISO()}
            value={v.date}
            onChange={(e) => set("date", e.target.value)}
            className="w-full bg-transparent text-sm font-semibold outline-none"
            required
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="sw-pax">Travellers</label>
        <div className={clsx("flex items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-sky", fieldH)}>
          <Users className="h-4.5 w-4.5 shrink-0 text-muted" />
          <select id="sw-pax" value={v.pax} onChange={(e) => set("pax", Number(e.target.value))} className="w-full bg-transparent text-sm font-semibold outline-none">
            {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? "adult" : "adults"}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="sw-cabin">Cabin</label>
        <div className={clsx("flex items-center rounded-xl border border-line bg-surface px-3 focus-within:border-sky", fieldH)}>
          <select id="sw-cabin" value={v.cabin} onChange={(e) => set("cabin", e.target.value as Cabin)} className="w-full bg-transparent text-sm font-semibold outline-none">
            {CABINS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="submit"
        className={clsx(
          "btn-cta",
          compact ? "col-span-2 h-11 md:col-span-1" : "h-14 text-base sm:col-span-2 lg:col-span-6 lg:mx-auto lg:mt-2 lg:w-64"
        )}
      >
        <Search className="h-4.5 w-4.5" /> {compact ? "Search" : "Search flights"}
      </button>
    </form>
  );
}
