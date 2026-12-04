import bcrypt from "bcryptjs";
import { getDb, publicUser, transaction, type UserRow } from "@/lib/db";
import { jsonError, setSessionCookie } from "@/lib/auth";
import { newId } from "@/lib/ids";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");

  if (name.length < 2) return jsonError("Please enter your name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Please enter a valid email");
  if (password.length < 6) return jsonError("Password must be at least 6 characters");

  const db = getDb();
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
    return jsonError("An account with this email already exists", 409);
  }

  const id = newId();
  const hash = await bcrypt.hash(password, 10);
  const [firstName, ...rest] = name.split(/\s+/);
  transaction(db, () => {
    db.prepare("INSERT INTO users (id, name, email, password_hash, wallet_balance) VALUES (?, ?, ?, ?, 0)").run(id, name, email, hash);
    // The account holder becomes the first saved traveller (details completed later in /profile)
    db.prepare(
      `INSERT INTO travellers (id, user_id, first_name, last_name, dob, gender, email, is_primary)
       VALUES (?, ?, ?, ?, '', 'OTHER', ?, 1)`
    ).run(newId(), id, firstName, rest.join(" ") || "-", email);
  });

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow;
  await setSessionCookie(id);
  return Response.json({ user: publicUser(user) }, { status: 201 });
}
