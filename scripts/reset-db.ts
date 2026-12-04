/**
 * Wipes ./data/skymate.db and re-seeds the demo data.
 * Usage: npm run db:reset   (stop the dev server first on Windows)
 */
import fs from "node:fs";
import path from "node:path";
import { openDatabase } from "../src/lib/db";
import { seedDatabase, DEMO_EMAIL, DEMO_PASSWORD } from "../src/lib/seed";

const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "skymate.db");
for (const suffix of ["", "-wal", "-shm"]) {
  if (fs.existsSync(dbPath + suffix)) fs.rmSync(dbPath + suffix);
}

const db = openDatabase(dbPath);
seedDatabase(db);

const count = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
console.log(`Seeded ${dbPath}`);
console.log(`  users=${count("users")} travellers=${count("travellers")} bookings=${count("bookings")} wallet_transactions=${count("wallet_transactions")}`);
console.log(`  login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
db.close();
