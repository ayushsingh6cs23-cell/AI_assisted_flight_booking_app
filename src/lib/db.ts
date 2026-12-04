import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL, WALLET_TABLE_SQL, seedDatabase } from "./seed";

/**
 * SQLite via Node's built-in `node:sqlite` (Node 22.13+ / 24): no native
 * module to compile or link, so it runs the same on every machine.
 * The file lives in ./data/skymate.db. Tables are created on first
 * connection and the demo data is seeded automatically when the database
 * is empty, so `npm run dev` just works.
 */
export type DB = DatabaseSync;

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "skymate.db");

declare global {
  var __skymateDb: DatabaseSync | undefined;
}

export function openDatabase(file: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  db.exec(SCHEMA_SQL);
  migrate(db);
  return db;
}

/**
 * SQLite can't ALTER a CHECK constraint, so when wallet_transactions was
 * created before CASHBACK_REVERSAL existed, rebuild it and copy the rows.
 */
function migrate(db: DatabaseSync) {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'wallet_transactions'").get() as { sql: string } | undefined;
  if (!row || row.sql.includes("CASHBACK_REVERSAL")) return;
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
      DROP INDEX IF EXISTS idx_wallet_user;
      ALTER TABLE wallet_transactions RENAME TO wallet_transactions_v1;
      ${WALLET_TABLE_SQL}
      INSERT INTO wallet_transactions (id, user_id, type, amount, balance_after, booking_id, method, note, reference, created_at)
        SELECT id, user_id, type, amount, balance_after, booking_id, method, note, reference, created_at FROM wallet_transactions_v1;
      DROP TABLE wallet_transactions_v1;
    `);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
}

function open() {
  const db = openDatabase(DB_PATH);
  const users = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (users.n === 0) seedDatabase(db);
  return db;
}

let migratedThisModule = false;

export function getDb() {
  if (!globalThis.__skymateDb) globalThis.__skymateDb = open();
  else if (!migratedThisModule) migrate(globalThis.__skymateDb); // dev hot-reload reuses the open DB
  migratedThisModule = true;
  return globalThis.__skymateDb;
}

/** Run `fn` inside BEGIN/COMMIT, rolling back if it throws. */
export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

// ---------- row types ----------
export type UserRow = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  phone: string | null;
  wallet_balance: number;
  created_at: string;
};

export type TravellerRow = {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  dob: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  phone: string | null;
  email: string | null;
  passport: string | null;
  nationality: string | null;
  is_primary: number;
  created_at: string;
};

export type BookingRow = {
  id: string;
  user_id: string;
  pnr: string;
  flight_json: string;
  travellers_json: string;
  seats_json: string;
  status: "CONFIRMED" | "CANCELLED" | "COMPLETED";
  amount: number;
  fare_json: string;
  contact_email: string | null;
  contact_phone: string | null;
  created_at: string;
  cancelled_at: string | null;
};

export type WalletTxnRow = {
  id: string;
  user_id: string;
  type: "CREDIT" | "DEBIT" | "REFUND" | "CASHBACK" | "CASHBACK_REVERSAL";
  amount: number;
  balance_after: number;
  booking_id: string | null;
  method: string | null;
  note: string | null;
  reference: string;
  created_at: string;
};

export function publicUser(u: UserRow) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, walletBalance: u.wallet_balance };
}
export type PublicUser = ReturnType<typeof publicUser>;
