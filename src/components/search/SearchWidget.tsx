"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { ArrowLeftRight, CalendarDays, Search, Users } from "lucide-react";
import { AirportPicker } from "./AirportPicker";
import { addDays, CABINS, prettyDate, todayISO, type Cabin } from "@/lib/format";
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
  const dateRef = useRef<HTMLInputElement>(null);
  // open the native calendar from anywhere on the field (Chrome/Edge/Safari 16+)
  const openPicker = () => {
    try {
      dateRef.current?.showPicker();
    } catch {
      dateRef.current?.focus();
    }
  };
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
          ? "grid-cols-2 lg:grid-cols-4 lg:items-end xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_148px_150px_196px_auto]"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 lg:items-end xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_164px_154px_200px]"
      )}
    >
      <div className={compact ? "col-span-2 xl:col-span-1" : "lg:col-span-2 xl:col-span-1"}>
        <AirportPicker label="From" kind="from" value={v.from} exclude={v.to} onChange={(c) => set("from", c)} compact={compact} />
      </div>
      <button
        type="button"
        onClick={() => setV((s) => ({ ...s, from: s.to, to: s.from }))}
        className={clsx(
          "hidden place-items-center self-end rounded-full border border-line bg-surface text-sky transition hover:rotate-180 hover:border-sky",
          compact ? "mb-1 h-9 w-9 xl:grid" : "mb-2.5 h-9 w-9 xl:grid"
        )}
        aria-label="Swap origin and destination"
      >
        <ArrowLeftRight className="h-4 w-4" />
      </button>
      <div className={compact ? "col-span-2 xl:col-span-1" : "lg:col-span-2 xl:col-span-1"}>
        <AirportPicker label="To" kind="to" value={v.to} exclude={v.from} onChange={(c) => set("to", c)} compact={compact} />
      </div>
      <div>
        <label className="label" htmlFor="sw-date">Departure</label>
        <div
          onClick={openPicker}
          className={clsx(
            "relative flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 transition hover:border-sky/50 focus-within:border-sky focus-within:ring-2 focus-within:ring-sky/20",
            fieldH
          )}
        >
          <CalendarDays className="pointer-events-none h-4.5 w-4.5 shrink-0 text-muted" />
          <span className="pointer-events-none truncate text-sm font-semibold" aria-hidden>
            {prettyDate(v.date)}
          </span>
          {/* the real input: invisible, covers the field; its picker button is stretched over it (globals.css) */}
          <input
            ref={dateRef}
            id="sw-date"
            type="date"
            min={todayISO()}
            value={v.date}
            onChange={(e) => e.target.value && set("date", e.target.value < todayISO() ? todayISO() : e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openPicker();
              }
            }}
            className="date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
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
      <div className={compact ? "col-span-2 lg:col-span-1" : ""}>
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
          compact ? "col-span-2 h-11 lg:col-span-1" : "h-14 text-base sm:col-span-2 lg:col-span-1 xl:col-span-6 xl:mx-auto xl:mt-2 xl:w-64"
        )}
      >
        <Search className="h-4.5 w-4.5" /> {compact ? "Search" : "Search flights"}
      </button>
    </form>
  );
}
