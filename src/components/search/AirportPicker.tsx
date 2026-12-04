"use client";

import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { MapPin, PlaneLanding, PlaneTakeoff } from "lucide-react";
import { getAirport, searchAirports } from "@/lib/data/airports";

export function AirportPicker({
  label,
  value,
  onChange,
  kind,
  exclude,
  compact = false,
}: {
  label: string;
  value: string;
  onChange: (code: string) => void;
  kind: "from" | "to";
  exclude?: string;
  compact?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = getAirport(value);
  const results = searchAirports(query, 8).filter((a) => a.code !== exclude);
  const Icon = kind === "from" ? PlaneTakeoff : PlaneLanding;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function choose(code: string) {
    onChange(code);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={wrap} className="relative">
      <label htmlFor={id} className="label">{label}</label>
      <div
        className={clsx(
          "flex cursor-text items-center gap-2.5 rounded-xl border bg-surface px-3 transition",
          open ? "border-sky ring-2 ring-sky/20" : "border-line hover:border-sky/40",
          compact ? "h-11" : "h-14"
        )}
        onClick={() => {
          setOpen(true);
          input.current?.focus();
        }}
      >
        <Icon className="h-4.5 w-4.5 shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <input
            id={id}
            ref={input}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            autoComplete="off"
            className="w-full bg-transparent text-sm font-semibold text-navy outline-none placeholder:font-normal placeholder:text-muted/70"
            placeholder={selected ? `${selected.city} (${selected.code})` : "City or airport"}
            value={open ? query : selected ? `${selected.city} (${selected.code})` : ""}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && open && results[active]) {
                e.preventDefault();
                choose(results[active].code);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
          />
          {!compact && selected && !open && <p className="truncate text-[11px] text-muted">{selected.name}</p>}
        </div>
      </div>

      {open && (
        <ul id={`${id}-list`} role="listbox" className="card absolute left-0 right-0 z-50 mt-2 max-h-80 overflow-auto p-1.5 sm:min-w-80">
          {results.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">No airports match “{query}”</li>}
          {results.map((a, i) => (
            <li key={a.code} role="option" aria-selected={a.code === value}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(a.code)}
                className={clsx("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left", i === active ? "bg-sky-50" : "hover:bg-canvas")}
              >
                <MapPin className="h-4 w-4 shrink-0 text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{a.city}, {a.country}</span>
                  <span className="block truncate text-xs text-muted">{a.name}</span>
                </span>
                <span className="rounded-md bg-canvas px-1.5 py-0.5 text-xs font-bold text-navy">{a.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
