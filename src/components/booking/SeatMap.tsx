"use client";

import clsx from "clsx";
import { SEAT_COLS, SEAT_ROWS, seatType } from "@/lib/seats";

const TYPE_STYLE = {
  window: "border-sky/40 bg-sky-50 text-sky hover:bg-sky/15",
  aisle: "border-mint/40 bg-mint-50 text-mint hover:bg-mint/15",
  middle: "border-line bg-surface text-muted hover:bg-canvas",
} as const;

/**
 * 20 rows × A–F, aisle between C and D. Click to select up to `max` seats;
 * when all are picked, clicking another seat swaps out the oldest pick.
 */
export function SeatMap({
  taken,
  selected,
  max,
  onChange,
  loading,
}: {
  taken: Set<string>;
  selected: string[];
  max: number;
  onChange: (seats: string[]) => void;
  loading?: boolean;
}) {
  function toggle(seat: string) {
    if (taken.has(seat)) return;
    if (selected.includes(seat)) onChange(selected.filter((s) => s !== seat));
    else if (selected.length < max) onChange([...selected, seat]);
    else onChange([...selected.slice(1), seat]);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-muted">
        <Legend className="border-sky/40 bg-sky-50" label="Window" />
        <Legend className="border-mint/40 bg-mint-50" label="Aisle" />
        <Legend className="border-line bg-surface" label="Middle" />
        <Legend className="border-sunset bg-sunset" label="Selected" />
        <Legend className="border-line bg-line" label="Taken" />
      </div>

      <div className="overflow-x-auto">
        <div className="mx-auto w-fit rounded-[2.5rem] border border-line bg-canvas px-4 pb-6 pt-10">
          <div className="mb-3 grid grid-cols-[24px_repeat(3,32px)_24px_repeat(3,32px)] gap-1.5 text-center text-[10px] font-semibold text-muted">
            <span />
            {SEAT_COLS.slice(0, 3).map((c) => <span key={c}>{c}</span>)}
            <span />
            {SEAT_COLS.slice(3).map((c) => <span key={c}>{c}</span>)}
          </div>
          <div className={clsx("space-y-1.5", loading && "pointer-events-none opacity-50")}>
            {Array.from({ length: SEAT_ROWS }, (_, r) => r + 1).map((row) => (
              <div key={row} className="grid grid-cols-[24px_repeat(3,32px)_24px_repeat(3,32px)] items-center gap-1.5">
                <span className="text-center text-[10px] text-muted">{row}</span>
                {SEAT_COLS.map((c, ci) => {
                  const seat = `${row}${c}`;
                  const isTaken = taken.has(seat);
                  const isSel = selected.includes(seat);
                  const btn = (
                    <button
                      key={seat}
                      type="button"
                      onClick={() => toggle(seat)}
                      disabled={isTaken}
                      title={isTaken ? `${seat} · taken` : `${seat} · ${seatType(seat)}`}
                      aria-label={`Seat ${seat}, ${seatType(seat)}${isTaken ? ", taken" : isSel ? ", selected" : ""}`}
                      aria-pressed={isSel}
                      className={clsx(
                        "h-8 w-8 rounded-t-lg rounded-b-md border text-[10px] font-bold transition",
                        isTaken
                          ? "cursor-not-allowed border-line bg-line text-transparent"
                          : isSel
                            ? "scale-105 border-sunset bg-sunset text-white shadow-soft"
                            : TYPE_STYLE[seatType(seat)]
                      )}
                    >
                      {isSel ? seat : isTaken ? "" : c}
                    </button>
                  );
                  return ci === 3 ? [<span key={`aisle-${row}`} />, btn] : btn;
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={clsx("h-3.5 w-3.5 rounded border", className)} />
      {label}
    </span>
  );
}
