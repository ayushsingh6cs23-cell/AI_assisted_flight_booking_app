import bcrypt from "bcryptjs";
import { getDb, publicUser, type UserRow } from "@/lib/db";
import { jsonError, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!email || !password) return jsonError("Email and password are required");

  const user = getDb().prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return jsonError("Incorrect email or password", 401);
  }
  await setSessionCookie(user.id);
  return Response.json({ user: publicUser(user) });
}
