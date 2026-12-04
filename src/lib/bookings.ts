/**
 * Server-side booking + wallet operations. Every money movement runs in a
 * single SQLite transaction (BEGIN IMMEDIATE … COMMIT / ROLLBACK), the
 * balance is re-read inside it, and prices always come from the flight
 * generator, never from the client.
 */
import { getDb, transaction, type BookingRow, type TravellerRow, type UserRow, type WalletTxnRow } from "./db";
import { getFlightById, hashString, type Flight } from "./flights";
import { getAirport, isDomestic } from "./data/airports";
import { CASHBACK_RATE, fareBreakdown } from "./pricing";
import { isOutflow } from "./seed";
import { newId, newPnr, newTxnRef } from "./ids";
import { autoAssignSeats, blockedSeats, isValidSeat } from "./seats";
import { minutesToHHMM, todayISO } from "./format";
import {
  normalizePhone,
  validateContact,
  validatePassenger,
  type ContactInput,
  type PassengerInput,
} from "./validation";

export class ApiError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}


// ---------- helpers ----------
export function isInternational(f: Pick<Flight, "from" | "to">) {
  return !isDomestic(getAirport(f.from)!) || !isDomestic(getAirport(f.to)!);
}

/** Local Date of departure (flight times are treated as local time). */
export function departureDate(f: Flight) {
  const [y, m, d] = f.date.split("-").map(Number);
  return new Date(y, m - 1, d, Math.floor(f.departMin / 60), f.departMin % 60);
}
/** Online booking closes 30 minutes before departure. */
export function bookingOpen(f: Flight) {
  return departureDate(f).getTime() >= Date.now() + 30 * 60_000;
}
export function arrivalDate(f: Flight) {
  return new Date(departureDate(f).getTime() + f.durationMin * 60_000);
}

export function takenSeats(flightId: string, excludeBookingId?: string) {
  const taken = blockedSeats(flightId);
  const rows = getDb()
    .prepare(
      `SELECT seats_json FROM bookings
       WHERE status = 'CONFIRMED' AND json_extract(flight_json, '$.id') = ? AND id IS NOT ?`
    )
    .all(flightId, excludeBookingId ?? null) as Array<{ seats_json: string }>;
  for (const r of rows) for (const s of JSON.parse(r.seats_json) as string[]) taken.add(s);
  return taken;
}

export function listTravellers(userId: string) {
  return getDb()
    .prepare("SELECT * FROM travellers WHERE user_id = ? ORDER BY is_primary DESC, rowid ASC")
    .all(userId) as unknown as TravellerRow[];
}

export function travellerDTO(t: TravellerRow) {
  return {
    id: t.id,
    firstName: t.first_name,
    lastName: t.last_name,
    dob: t.dob,
    gender: t.gender,
    phone: t.phone ?? "",
    email: t.email ?? "",
    passport: t.passport ?? "",
    nationality: t.nationality ?? "Indian",
    isPrimary: !!t.is_primary,
  };
}
export type TravellerDTO = ReturnType<typeof travellerDTO>;

// ---------- DTO ----------
export type BookingPassenger = {
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  email?: string;
  phone?: string;
  passport?: string;
  travellerId?: string | null;
};

export type DisplayStatus = "UPCOMING" | "COMPLETED" | "CANCELLED";

export function bookingDTO(row: BookingRow, txns: WalletTxnRow[] = []) {
  const flight = JSON.parse(row.flight_json) as Flight;
  const passengers = JSON.parse(row.travellers_json) as BookingPassenger[];
  const seats = JSON.parse(row.seats_json) as string[];
  const fare = JSON.parse(row.fare_json) as ReturnType<typeof fareBreakdown> & { cashback?: number };
  const dep = departureDate(flight);
  const status: DisplayStatus =
    row.status === "CANCELLED" ? "CANCELLED" : row.status === "COMPLETED" || dep.getTime() < Date.now() ? "COMPLETED" : "UPCOMING";
  // deterministic gate / terminal / boarding time for the boarding pass
  const h = hashString(`${row.pnr}|${flight.flightNumber}`);
  const gate = `${"ABCDE"[h % 5]}${(h >> 3) % 30 + 1}`;
  const terminal = `T${(h >> 8) % 3 + 1}`;
  const boardingMin = flight.departMin - (isInternational(flight) ? 60 : 45);
  return {
    id: row.id,
    pnr: row.pnr,
    rawStatus: row.status,
    status,
    flight,
    passengers,
    seats,
    amount: row.amount,
    fare,
    contact: { email: row.contact_email, phone: row.contact_phone },
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
    departsAt: dep.toISOString(),
    arrivesAt: arrivalDate(flight).toISOString(),
    gate,
    terminal,
    boardingTime: minutesToHHMM(boardingMin),
    canCancel: status === "UPCOMING",
    transactions: txns.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      balanceAfter: t.balance_after,
      reference: t.reference,
      method: t.method,
      note: t.note,
      createdAt: t.created_at,
    })),
  };
}
export type BookingDTO = ReturnType<typeof bookingDTO>;

function txnsFor(bookingId: string) {
  return getDb()
    .prepare("SELECT * FROM wallet_transactions WHERE booking_id = ? ORDER BY created_at, rowid")
    .all(bookingId) as unknown as WalletTxnRow[];
}

export function listBookings(userId: string) {
  const rows = getDb()
    .prepare("SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as unknown as BookingRow[];
  return rows.map((r) => bookingDTO(r));
}

export function getBookingByPnr(userId: string, pnr: string) {
  const row = getDb()
    .prepare("SELECT * FROM bookings WHERE user_id = ? AND pnr = ?")
    .get(userId, pnr.toUpperCase()) as unknown as BookingRow | undefined;
  return row ? bookingDTO(row, txnsFor(row.id)) : null;
}

// ---------- wallet primitive (call inside a transaction) ----------
function postTxn(
  userId: string,
  type: WalletTxnRow["type"],
  amount: number,
  opts: { bookingId?: string | null; method: string; note: string }
) {
  const db = getDb();
  const user = db.prepare("SELECT wallet_balance FROM users WHERE id = ?").get(userId) as { wallet_balance: number } | undefined;
  if (!user) throw new ApiError(404, "User not found");
  const delta = isOutflow(type) ? -amount : amount;
  const balanceAfter = user.wallet_balance + delta;
  if (balanceAfter < 0) throw new ApiError(402, "Insufficient wallet balance");
  db.prepare("UPDATE users SET wallet_balance = ? WHERE id = ?").run(balanceAfter, userId);
  const id = newId();
  db.prepare(
    `INSERT INTO wallet_transactions (id, user_id, type, amount, balance_after, booking_id, method, note, reference, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
  ).run(id, userId, type, amount, balanceAfter, opts.bookingId ?? null, opts.method, opts.note, newTxnRef(type === "REFUND" ? "RFD" : type.startsWith("CASHBACK") ? "CB" : "TXN"));
  return { id, balanceAfter };
}

// ---------- top up ----------
export function topUpWallet(userId: string, amount: number, method: string, note: string) {
  if (!Number.isInteger(amount) || amount < 1 || amount > 100000) throw new ApiError(400, "Amount must be between ₹1 and ₹1,00,000");
  return transaction(getDb(), () => postTxn(userId, "CREDIT", amount, { method, note }));
}

// ---------- create booking ----------
export type CreateBookingInput = {
  flightId: string;
  passengers: PassengerInput[];
  contact: ContactInput;
  seats?: string[];
  travellerIds?: Array<string | null>;
};

export function createBooking(user: UserRow, input: CreateBookingInput) {
  const flight = getFlightById(String(input.flightId ?? ""));
  if (!flight) throw new ApiError(404, "This flight no longer exists. Please search again.");
  if (!bookingOpen(flight) || flight.date < todayISO()) {
    throw new ApiError(400, "This flight has already departed or closed for booking");
  }

  const passengers = Array.isArray(input.passengers) ? input.passengers : [];
  if (passengers.length < 1 || passengers.length > 9) throw new ApiError(400, "Add between 1 and 9 travellers");
  if (passengers.length > flight.seatsLeft + 20) throw new ApiError(400, "Not enough seats left on this flight");

  const international = isInternational(flight);
  const fieldErrors: Record<string, Record<string, string>> = {};
  passengers.forEach((p, i) => {
    const e = validatePassenger({ ...emptyFields, ...p } as PassengerInput, { international });
    if (Object.keys(e).length) fieldErrors[`passenger${i}`] = e as Record<string, string>;
  });
  const ce = validateContact(input.contact ?? { email: "", phone: "" });
  if (Object.keys(ce).length) fieldErrors.contact = ce as Record<string, string>;
  if (Object.keys(fieldErrors).length) throw new ApiError(422, "Please fix the highlighted details", { fieldErrors });

  // server-side price: never trust the client
  const fare = fareBreakdown(flight.price, passengers.length);
  const cashback = Math.round(fare.total * CASHBACK_RATE);
  const db = getDb();

  return transaction(db, () => {
    // seats: validate requested ones, auto-assign the rest
    const taken = takenSeats(flight.id);
    const requested = [...new Set((input.seats ?? []).map((s) => String(s).toUpperCase()))].slice(0, passengers.length);
    for (const s of requested) {
      if (!isValidSeat(s)) throw new ApiError(400, `Seat ${s} does not exist`);
      if (taken.has(s)) throw new ApiError(409, `Seat ${s} was just taken. Please pick another.`, { seatTaken: s });
    }
    const seats = autoAssignSeats(taken, passengers.length, requested);
    if (seats.length < passengers.length) throw new ApiError(409, "Not enough free seats on this flight");

    // balance re-checked inside the transaction
    const { wallet_balance } = db.prepare("SELECT wallet_balance FROM users WHERE id = ?").get(user.id) as { wallet_balance: number };
    if (wallet_balance < fare.total) {
      throw new ApiError(402, "Insufficient wallet balance", { balance: wallet_balance, required: fare.total, shortfall: fare.total - wallet_balance });
    }

    let pnr = newPnr();
    while (db.prepare("SELECT 1 FROM bookings WHERE pnr = ?").get(pnr)) pnr = newPnr();
    const bookingId = newId();
    const pax: BookingPassenger[] = passengers.map((p, i) => ({
      firstName: p.firstName.trim(),
      lastName: p.lastName.trim(),
      dob: p.dob,
      gender: p.gender,
      email: p.email.trim().toLowerCase(),
      phone: normalizePhone(p.phone),
      passport: p.passport?.trim().toUpperCase() || undefined,
      travellerId: input.travellerIds?.[i] ?? null,
    }));

    db.prepare(
      `INSERT INTO bookings (id, user_id, pnr, flight_json, travellers_json, seats_json, status, amount, fare_json, contact_email, contact_phone, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, ?, ?, ?, datetime('now'))`
    ).run(
      bookingId,
      user.id,
      pnr,
      JSON.stringify(flight),
      JSON.stringify(pax),
      JSON.stringify(seats),
      fare.total,
      JSON.stringify({ ...fare, cashback }),
      input.contact.email.trim().toLowerCase(),
      normalizePhone(input.contact.phone)
    );
    const route = `${flight.from} → ${flight.to}`;
    postTxn(user.id, "DEBIT", fare.total, { bookingId, method: "WALLET", note: `Flight ${flight.flightNumber} ${route} · PNR ${pnr}` });
    const cb = postTxn(user.id, "CASHBACK", cashback, { bookingId, method: "SYSTEM", note: `2% wallet cashback · PNR ${pnr}` });

    return { pnr, bookingId, amount: fare.total, cashback, balance: cb.balanceAfter, seats };
  });
}

const emptyFields = { firstName: "", lastName: "", dob: "", gender: "", email: "", phone: "", passport: "" };

// ---------- cancel ----------
export function cancelBooking(userId: string, pnr: string) {
  const db = getDb();
  return transaction(db, () => {
    const row = db.prepare("SELECT * FROM bookings WHERE user_id = ? AND pnr = ?").get(userId, pnr.toUpperCase()) as unknown as BookingRow | undefined;
    if (!row) throw new ApiError(404, "Booking not found");
    if (row.status === "CANCELLED") throw new ApiError(409, "This booking is already cancelled");
    const flight = JSON.parse(row.flight_json) as Flight;
    if (row.status === "COMPLETED" || departureDate(flight).getTime() < Date.now()) {
      throw new ApiError(400, "This flight has already departed and can't be cancelled");
    }
    db.prepare("UPDATE bookings SET status = 'CANCELLED', cancelled_at = datetime('now') WHERE id = ?").run(row.id);
    // Policy: full refund of the amount paid, then reverse the cashback this
    // booking earned. Both rows are linked to the same booking, in this same transaction.
    const refund = row.amount;
    let r = postTxn(userId, "REFUND", refund, { bookingId: row.id, method: "WALLET", note: `Refund for cancelled PNR ${row.pnr} · ${flight.flightNumber}` });
    const sums = db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN type = 'CASHBACK' THEN amount ELSE 0 END), 0) AS earned,
                COALESCE(SUM(CASE WHEN type = 'CASHBACK_REVERSAL' THEN amount ELSE 0 END), 0) AS reversed
         FROM wallet_transactions WHERE booking_id = ?`
      )
      .get(row.id) as { earned: number; reversed: number };
    // never take the wallet below zero: reverse only what is available
    const cashbackReversed = Math.max(0, Math.min(sums.earned - sums.reversed, r.balanceAfter));
    if (cashbackReversed > 0) {
      r = postTxn(userId, "CASHBACK_REVERSAL", cashbackReversed, { bookingId: row.id, method: "SYSTEM", note: `Cashback reversed for cancelled PNR ${row.pnr}` });
    }
    return { pnr: row.pnr, refund, cashbackReversed, balance: r.balanceAfter };
  });
}

// ---------- wallet summary + ledger ----------
export function walletSummary(userId: string) {
  const db = getDb();
  const user = db.prepare("SELECT wallet_balance FROM users WHERE id = ?").get(userId) as { wallet_balance: number } | undefined;
  if (!user) throw new ApiError(404, "User not found");
  const rows = db
    .prepare(
      `SELECT t.*, b.pnr AS b_pnr, b.status AS b_status, json_extract(b.flight_json, '$.from') AS b_from,
              json_extract(b.flight_json, '$.to') AS b_to, json_extract(b.flight_json, '$.flightNumber') AS b_flight
       FROM wallet_transactions t LEFT JOIN bookings b ON b.id = t.booking_id
       WHERE t.user_id = ? ORDER BY t.created_at DESC, t.rowid DESC`
    )
    .all(userId) as unknown as Array<WalletTxnRow & { b_pnr: string | null; b_status: string | null; b_from: string | null; b_to: string | null; b_flight: string | null }>;

  const sum = (type: string) => rows.filter((r) => r.type === type).reduce((a, r) => a + r.amount, 0);
  const totals = {
    added: sum("CREDIT"),
    spent: sum("DEBIT"),
    refunded: sum("REFUND"),
    cashbackEarned: sum("CASHBACK"),
    cashbackReversed: sum("CASHBACK_REVERSAL"),
  };

  // last 6 calendar months (local), spent vs refunded
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-IN", { month: "short" }), spent: 0, refunded: 0 };
  });
  for (const r of rows) {
    const d = new Date(r.created_at.replace(" ", "T") + "Z");
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const m = months.find((x) => x.key === key);
    if (!m) continue;
    if (r.type === "DEBIT") m.spent += r.amount;
    if (r.type === "REFUND") m.refunded += r.amount;
  }

  return {
    balance: user.wallet_balance,
    totals: { ...totals, cashbackNet: totals.cashbackEarned - totals.cashbackReversed, netSpent: totals.spent - totals.refunded },
    monthly: months,
    transactions: rows.map((r) => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      balanceAfter: r.balance_after,
      method: r.method,
      note: r.note,
      reference: r.reference,
      createdAt: r.created_at,
      booking: r.b_pnr ? { pnr: r.b_pnr, from: r.b_from, to: r.b_to, flightNumber: r.b_flight, status: r.b_status } : null,
    })),
  };
}
export type WalletSummary = ReturnType<typeof walletSummary>;

export function apiErrorResponse(e: unknown) {
  if (e instanceof ApiError) return Response.json({ error: e.message, ...e.extra }, { status: e.status });
  console.error(e);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
