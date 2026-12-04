import type { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { generateFlights, type Flight } from "./flights";
import { addDays, todayISO } from "./format";
import { newId, newPnr, newTxnRef } from "./ids";
import { cashbackFor, fareBreakdown } from "./pricing";

export const WALLET_TXN_TYPES = ["CREDIT", "DEBIT", "REFUND", "CASHBACK", "CASHBACK_REVERSAL"] as const;

/** Kept separate so db.ts can rebuild the table when the CHECK list changes. */
export const WALLET_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('CREDIT','DEBIT','REFUND','CASHBACK','CASHBACK_REVERSAL')),
  amount INTEGER NOT NULL,        -- always positive; the type gives the sign
  balance_after INTEGER NOT NULL,
  booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
  method TEXT,                    -- UPI / CARD / NETBANKING / WALLET / SYSTEM
  note TEXT,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_transactions(user_id, created_at);
`;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  wallet_balance INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS travellers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('MALE','FEMALE','OTHER')),
  phone TEXT,
  email TEXT,
  passport TEXT,
  nationality TEXT DEFAULT 'Indian',
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_travellers_user ON travellers(user_id);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pnr TEXT NOT NULL UNIQUE,
  flight_json TEXT NOT NULL,      -- snapshot of the Flight at booking time
  travellers_json TEXT NOT NULL,  -- passengers on this booking
  seats_json TEXT NOT NULL,       -- ["12A","12B"]
  status TEXT NOT NULL CHECK (status IN ('CONFIRMED','CANCELLED','COMPLETED')),
  amount INTEGER NOT NULL,        -- total paid, INR
  fare_json TEXT NOT NULL,        -- price breakdown
  contact_email TEXT,
  contact_phone TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);

${WALLET_TABLE_SQL}
`;


/** DEBIT and CASHBACK_REVERSAL take money out; everything else adds. */
export const isOutflow = (type: string) => type === "DEBIT" || type === "CASHBACK_REVERSAL";

export const DEMO_EMAIL = "demo@skymate.app";
export const DEMO_PASSWORD = "demo123";

export { fareBreakdown };

/** SQLite datetime format (UTC), `daysAgo` days before now, at the given local hour. */
function stamp(daysAgo: number, hour: number, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString().replace("T", " ").slice(0, 19);
}

export function seedDatabase(db: DatabaseSync) {
  const userId = newId();
  const t1 = newId();
  const t2 = newId();

  // Aarav (the account holder) is ALWAYS traveller #1: is_primary=1 and inserted first.
  const travellers = [
    { id: t1, first_name: "Aarav", last_name: "Sharma", dob: "1998-04-12", gender: "MALE", phone: "9876543210", email: DEMO_EMAIL, passport: "P1234567", nationality: "Indian", is_primary: 1 },
    { id: t2, first_name: "Priya", last_name: "Sharma", dob: "2000-09-23", gender: "FEMALE", phone: "9123456780", email: "priya.sharma@example.com", passport: null, nationality: "Indian", is_primary: 0 },
  ];

  const pickFlight = (from: string, to: string, date: string, prefer: (f: Flight) => boolean) => {
    const flights = generateFlights({ from, to, date });
    return flights.find(prefer) ?? flights[0];
  };
  const today = todayISO();

  // Booking 3 (oldest): BOM -> GOI, booked ~88 days ago, cancelled ~80 days ago
  const f3 = pickFlight("BOM", "GOI", addDays(today, -74), (f) => f.stops === 0 && f.departMin >= 600);
  const fare3 = fareBreakdown(f3.price, 1);
  // Booking 1: completed trip ~3 weeks ago (BLR -> DEL, 1 pax)
  const f1 = pickFlight("BLR", "DEL", addDays(today, -19), (f) => f.stops === 0 && f.departMin >= 420);
  const fare1 = fareBreakdown(f1.price, 1);
  // Booking 2: upcoming trip in ~10 days (DEL -> GOI, 2 pax)
  const f2 = pickFlight("DEL", "GOI", addDays(today, 10), (f) => f.stops === 0 && f.departMin >= 480);
  const fare2 = fareBreakdown(f2.price, 2);

  const mk = (f: Flight, fare: ReturnType<typeof fareBreakdown>, pax: typeof travellers, seats: string[], status: string, created: string, cancelled: string | null = null) => ({
    id: newId(), pnr: newPnr(), flight: f, pax, seats, fare: { ...fare, cashback: cashbackFor(fare.total) }, status, created, cancelled,
  });
  const booking3 = mk(f3, fare3, [travellers[0]], ["11A"], "CANCELLED", stamp(88, 13, 20), stamp(80, 9, 45));
  const booking1 = mk(f1, fare1, [travellers[0]], ["14C"], "COMPLETED", stamp(34, 21, 14));
  const booking2 = mk(f2, fare2, travellers, ["8A", "8B"], "CONFIRMED", stamp(4, 19, 42));
  const cb = (b: typeof booking1) => b.fare.cashback;
  const route = (b: typeof booking1) => `${b.flight.from} → ${b.flight.to}`;

  // Ledger: three months of activity that lands on exactly ₹25,000 (enough for two live demo bookings).
  // The UPI top-up 12 days ago is the balancing entry.
  const TARGET = 25000;
  const balancing = Math.max(1000, TARGET - (15000 + 5000 + 2000) + fare1.total - cb(booking1) + fare2.total - cb(booking2));
  type L = { type: string; amount: number; booking: typeof booking1 | null; method: string; note: string; at: string };
  const ledger: L[] = [
    { type: "CREDIT", amount: 15000, booking: null, method: "UPI", note: "Added money via UPI (aarav@okaxis)", at: stamp(95, 10, 5) },
    { type: "DEBIT", amount: fare3.total, booking: booking3, method: "WALLET", note: `Flight ${f3.flightNumber} ${route(booking3)} · PNR ${booking3.pnr}`, at: booking3.created },
    { type: "CASHBACK", amount: cb(booking3), booking: booking3, method: "SYSTEM", note: `2% wallet cashback · PNR ${booking3.pnr}`, at: booking3.created },
    { type: "REFUND", amount: fare3.total, booking: booking3, method: "WALLET", note: `Refund for cancelled PNR ${booking3.pnr} · ${f3.flightNumber}`, at: booking3.cancelled! },
    { type: "CASHBACK_REVERSAL", amount: cb(booking3), booking: booking3, method: "SYSTEM", note: `Cashback reversed for cancelled PNR ${booking3.pnr}`, at: booking3.cancelled! },
    { type: "CREDIT", amount: 5000, booking: null, method: "CARD", note: "Added money via Card (card •••• 4242)", at: stamp(60, 18, 30) },
    { type: "DEBIT", amount: fare1.total, booking: booking1, method: "WALLET", note: `Flight ${f1.flightNumber} ${route(booking1)} · PNR ${booking1.pnr}`, at: booking1.created },
    { type: "CASHBACK", amount: cb(booking1), booking: booking1, method: "SYSTEM", note: `2% wallet cashback · PNR ${booking1.pnr}`, at: booking1.created },
    { type: "CREDIT", amount: balancing, booking: null, method: "UPI", note: "Added money via UPI (aarav@okaxis)", at: stamp(12, 11, 10) },
    { type: "CREDIT", amount: 2000, booking: null, method: "CARD", note: "Added money via Card (card •••• 1881)", at: stamp(6, 20, 5) },
    { type: "DEBIT", amount: fare2.total, booking: booking2, method: "WALLET", note: `Flight ${f2.flightNumber} ${route(booking2)} · PNR ${booking2.pnr}`, at: booking2.created },
    { type: "CASHBACK", amount: cb(booking2), booking: booking2, method: "SYSTEM", note: `2% wallet cashback · PNR ${booking2.pnr}`, at: booking2.created },
  ];

  const run = () => {
    let balance = 0;
    for (const l of ledger) balance += isOutflow(l.type) ? -l.amount : l.amount;
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, phone, wallet_balance, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(userId, "Aarav Sharma", DEMO_EMAIL, bcrypt.hashSync(DEMO_PASSWORD, 10), "9876543210", balance, stamp(100, 12));

    const insT = db.prepare(
      `INSERT INTO travellers (id, user_id, first_name, last_name, dob, gender, phone, email, passport, nationality, is_primary)
       VALUES (@id, @user_id, @first_name, @last_name, @dob, @gender, @phone, @email, @passport, @nationality, @is_primary)`
    );
    for (const t of travellers) insT.run({ ...t, user_id: userId });

    const insB = db.prepare(
      `INSERT INTO bookings (id, user_id, pnr, flight_json, travellers_json, seats_json, status, amount, fare_json, contact_email, contact_phone, created_at, cancelled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of [booking3, booking1, booking2]) {
      const pax = b.pax.map((p) => ({ firstName: p.first_name, lastName: p.last_name, dob: p.dob, gender: p.gender, email: p.email, phone: p.phone, travellerId: p.id }));
      insB.run(b.id, userId, b.pnr, JSON.stringify(b.flight), JSON.stringify(pax), JSON.stringify(b.seats), b.status, b.fare.total, JSON.stringify(b.fare), DEMO_EMAIL, "9876543210", b.created, b.cancelled);
    }

    const insW = db.prepare(
      `INSERT INTO wallet_transactions (id, user_id, type, amount, balance_after, booking_id, method, note, reference, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    let running = 0;
    for (const l of ledger) {
      running += isOutflow(l.type) ? -l.amount : l.amount;
      if (running < 0) throw new Error("Seed ledger went negative");
      const prefix = l.type === "REFUND" ? "RFD" : l.type.startsWith("CASHBACK") ? "CB" : "TXN";
      insW.run(newId(), userId, l.type, l.amount, running, l.booking?.id ?? null, l.method, l.note, newTxnRef(prefix), l.at);
    }
  };
  db.exec("BEGIN");
  try {
    run();
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
