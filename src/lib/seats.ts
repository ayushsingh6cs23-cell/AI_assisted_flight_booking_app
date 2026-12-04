/**
 * Seat map helpers (shared by client and server).
 * 20 rows × 6 seats (A–F), aisle between C and D. Some seats are
 * "already taken" deterministically per flight id, so the map looks the
 * same every time; seats booked on SkyMate are added on top by the server.
 */
import { hashString, mulberry32 } from "./flights";

export const SEAT_ROWS = 20;
export const SEAT_COLS = ["A", "B", "C", "D", "E", "F"] as const;
export type SeatType = "window" | "middle" | "aisle";

export function seatType(seat: string): SeatType {
  const col = seat.slice(-1);
  if (col === "A" || col === "F") return "window";
  if (col === "C" || col === "D") return "aisle";
  return "middle";
}

export function isValidSeat(seat: string) {
  const m = /^(\d{1,2})([A-F])$/.exec(seat);
  return !!m && Number(m[1]) >= 1 && Number(m[1]) <= SEAT_ROWS;
}

export function allSeats() {
  const out: string[] = [];
  for (let r = 1; r <= SEAT_ROWS; r++) for (const c of SEAT_COLS) out.push(`${r}${c}`);
  return out;
}

/** ~40% of seats pre-taken, deterministic per flight. */
export function blockedSeats(flightId: string): Set<string> {
  const rng = mulberry32(hashString(`seats|${flightId}`));
  const taken = new Set<string>();
  for (const s of allSeats()) if (rng() < 0.4) taken.add(s);
  return taken;
}

/** Pick `count` free seats, preferring seats together in one row (from row 6 back). */
export function autoAssignSeats(taken: Set<string>, count: number, already: string[] = []): string[] {
  const chosen = [...already];
  const isFree = (s: string) => !taken.has(s) && !chosen.includes(s);
  const need = count - chosen.length;
  if (need <= 0) return chosen.slice(0, count);
  const rowOrder = [...Array.from({ length: SEAT_ROWS - 5 }, (_, i) => i + 6), 1, 2, 3, 4, 5];
  // try to seat everyone side by side
  for (const r of rowOrder) {
    for (const block of [["A", "B", "C"], ["D", "E", "F"], ["C", "D"]]) {
      const free = block.map((c) => `${r}${c}`).filter(isFree);
      if (free.length >= need) return [...chosen, ...free.slice(0, need)];
    }
  }
  for (const r of rowOrder) for (const c of SEAT_COLS) if (chosen.length < count && isFree(`${r}${c}`)) chosen.push(`${r}${c}`);
  return chosen;
}
