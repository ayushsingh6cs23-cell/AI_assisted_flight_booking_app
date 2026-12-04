import type { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { generateFlights, type Flight } from "./flights";
import { addDays, todayISO } from "./format";
import { newId, newPnr, newTxnRef } from "./ids";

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

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('CREDIT','DEBIT','REFUND','CASHBACK')),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
  method TEXT,                    -- UPI / CARD / NETBANKING / WALLET / SYSTEM
  note TEXT,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_transactions(user_id, created_at);
`;

export const DEMO_EMAIL = "demo@skymate.app";
export const DEMO_PASSWORD = "demo123";

export function fareBreakdown(pricePerPax: number, pax: number) {
  const base = pricePerPax * pax;
  const taxes = Math.round(base * 0.12);
  const convenienceFee = 199 * pax;
  const total = base + taxes + convenienceFee;
  return { perPax: pricePerPax, pax, base, taxes, convenienceFee, discount: 0, total };
}

/** SQLite datetime format, `daysAgo` days before now, at the given hour. */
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

  const travellers = [
    { id: t1, first_name: "Aarav", last_name: "Sharma", dob: "1998-04-12", gender: "MALE", phone: "9876543210", email: DEMO_EMAIL, passport: "P1234567", nationality: "Indian", is_primary: 1 },
    { id: t2, first_name: "Priya", last_name: "Sharma", dob: "2000-09-23", gender: "FEMALE", phone: "9123456780", email: "priya.sharma@example.com", passport: null, nationality: "Indian", is_primary: 0 },
  ];

  const pickFlight = (from: string, to: string, date: string, prefer: (f: Flight) => boolean) => {
    const flights = generateFlights({ from, to, date });
    return flights.find(prefer) ?? flights[0];
  };

  // Booking 1: a completed trip ~3 weeks ago (BLR -> DEL, 1 pax)
  const pastDate = addDays(todayISO(), -19);
  const f1 = pickFlight("BLR", "DEL", pastDate, (f) => f.stops === 0 && f.departMin >= 420);
  const fare1 = fareBreakdown(f1.price, 1);
  // Booking 2: an upcoming trip in ~10 days (DEL -> GOI, 2 pax)
  const upcomingDate = addDays(todayISO(), 10);
  const f2 = pickFlight("DEL", "GOI", upcomingDate, (f) => f.stops === 0 && f.departMin >= 480);
  const fare2 = fareBreakdown(f2.price, 2);

  const booking1 = { id: newId(), pnr: newPnr(), flight: f1, pax: [travellers[0]], seats: ["14C"], fare: fare1, status: "COMPLETED", created: stamp(34, 21, 14) };
  const booking2 = { id: newId(), pnr: newPnr(), flight: f2, pax: travellers, seats: ["8A", "8B"], fare: fare2, status: "CONFIRMED", created: stamp(4, 19, 42) };

  // Ledger that ends exactly at ₹10,000
  const FINAL = 10000;
  const cashback = 150;
  const topUp = FINAL + fare1.total + fare2.total - cashback - 2000;
  const ledger: Array<{ type: string; amount: number; booking: string | null; method: string; note: string; at: string }> = [
    { type: "CREDIT", amount: topUp, booking: null, method: "UPI", note: "Added money via UPI (aarav@okaxis)", at: stamp(40, 10, 5) },
    { type: "DEBIT", amount: fare1.total, booking: booking1.id, method: "WALLET", note: `Flight ${f1.flightNumber} BLR → DEL`, at: booking1.created },
    { type: "CASHBACK", amount: cashback, booking: booking1.id, method: "SYSTEM", note: "SkyMate wallet cashback", at: stamp(33, 9, 0) },
    { type: "CREDIT", amount: 2000, booking: null, method: "CARD", note: "Added money via card •••• 4242", at: stamp(6, 18, 30) },
    { type: "DEBIT", amount: fare2.total, booking: booking2.id, method: "WALLET", note: `Flight ${f2.flightNumber} DEL → GOI`, at: booking2.created },
  ];

  const run = () => {
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, phone, wallet_balance, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(userId, "Aarav Sharma", DEMO_EMAIL, bcrypt.hashSync(DEMO_PASSWORD, 10), "9876543210", FINAL, stamp(45, 12));

    const insT = db.prepare(
      `INSERT INTO travellers (id, user_id, first_name, last_name, dob, gender, phone, email, passport, nationality, is_primary)
       VALUES (@id, @user_id, @first_name, @last_name, @dob, @gender, @phone, @email, @passport, @nationality, @is_primary)`
    );
    for (const t of travellers) insT.run({ ...t, user_id: userId });

    const insB = db.prepare(
      `INSERT INTO bookings (id, user_id, pnr, flight_json, travellers_json, seats_json, status, amount, fare_json, contact_email, contact_phone, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of [booking1, booking2]) {
      const pax = b.pax.map((p) => ({ firstName: p.first_name, lastName: p.last_name, dob: p.dob, gender: p.gender, travellerId: p.id }));
      insB.run(b.id, userId, b.pnr, JSON.stringify(b.flight), JSON.stringify(pax), JSON.stringify(b.seats), b.status, b.fare.total, JSON.stringify(b.fare), DEMO_EMAIL, "9876543210", b.created);
    }

    const insW = db.prepare(
      `INSERT INTO wallet_transactions (id, user_id, type, amount, balance_after, booking_id, method, note, reference, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    let balance = 0;
    for (const l of ledger) {
      balance += l.type === "DEBIT" ? -l.amount : l.amount;
      insW.run(newId(), userId, l.type, l.amount, balance, l.booking, l.method, l.note, newTxnRef(), l.at);
    }
    if (balance !== FINAL) throw new Error(`Seed ledger mismatch: ${balance}`);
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
