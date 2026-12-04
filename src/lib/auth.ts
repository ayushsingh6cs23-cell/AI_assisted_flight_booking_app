import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDb, publicUser, type UserRow } from "./db";

export const SESSION_COOKIE = "skymate_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.JWT_SECRET || "skymate-dev-secret-change-me-in-production-please";
  return new TextEncoder().encode(s);
}

export async function createSessionToken(userId: string) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function setSessionCookie(userId: string) {
  const token = await createSessionToken(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user's row, or null. */
export async function getSessionUserRow(): Promise<UserRow | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(payload.sub) as UserRow | undefined;
    return row ?? null;
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  const row = await getSessionUserRow();
  return row ? publicUser(row) : null;
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
