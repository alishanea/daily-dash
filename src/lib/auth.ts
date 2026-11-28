import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { read, tx, uid, nowIso, HttpError, audit } from "./db";
import type { Role, User } from "./types";

const SESSION_COOKIE = "dd_session";
const SESSION_TTL_SEC: Record<Role, number> = {
  customer: 7 * 86400,
  merchant_operator: 12 * 3600,
  merchant_manager: 12 * 3600,
  rider: 12 * 3600, // short-lived rider sessions (PRD §13.1)
  admin: 8 * 3600,
};

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set in production");
  return s ?? "dev-only-insecure-session-secret";
}

const hash = (v: string) => crypto.createHmac("sha256", secret()).update(v).digest("hex");

function sign(payload: object) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verify(token: string): { uid: string; exp: number } | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const p = JSON.parse(Buffer.from(body, "base64url").toString());
  if (typeof p.exp !== "number" || p.exp < Date.now() / 1000) return null;
  return p;
}

const normPhone = (p: string) => p.replace(/\D/g, "").slice(-10);

/** Request OTP. In dev (no SMS provider configured) the code is returned so it can be shown on screen. */
export async function requestOtp(phoneRaw: string) {
  const phone = normPhone(phoneRaw);
  if (phone.length !== 10) throw new HttpError(400, "Enter a valid 10-digit mobile number");
  const smsConfigured = Boolean(process.env.SMS_PROVIDER_API_KEY);
  const showDevCode = !smsConfigured && (process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_OTP === "true");
  if (!smsConfigured && !showDevCode) throw new HttpError(503, "SMS sign-in is not configured yet");
  const code = String(crypto.randomInt(100000, 1000000));
  await tx((db) => {
    db.otps = db.otps.filter((o) => o.phone !== phone && new Date(o.expiresAt) > new Date());
    db.otps.push({ phone, codeHash: hash(phone + code), expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(), attempts: 0 });
  });
  // TODO: send via configured SMS/WhatsApp provider once selected (PRD §17.2). Never log the OTP.
  return { sent: true, devCode: showDevCode ? code : undefined };
}

export async function verifyOtp(phoneRaw: string, code: string, name?: string, email?: string) {
  const phone = normPhone(phoneRaw);
  const user = await tx((db) => {
    const o = db.otps.find((x) => x.phone === phone);
    if (!o || new Date(o.expiresAt) < new Date()) throw new HttpError(400, "OTP expired — request a new one");
    if (o.attempts >= 5) throw new HttpError(429, "Too many attempts — request a new OTP");
    o.attempts++;
    if (o.codeHash !== hash(phone + code.trim())) throw new HttpError(400, "Incorrect OTP");
    db.otps = db.otps.filter((x) => x !== o);
    let u = db.users.find((x) => x.phone === phone);
    if (!u) {
      u = { id: uid("u"), phone, name: name?.trim() || "Customer", role: "customer", status: "active", createdAt: nowIso(), email: email?.trim() || undefined };
      db.users.push(u);
      audit(db, u.id, "customer.signup", "user", u.id);
    }
    if (u.status !== "active") throw new HttpError(403, "Account disabled");
    return u;
  });
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC[user.role];
  (await cookies()).set(SESSION_COOKIE, sign({ uid: user.id, exp }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_TTL_SEC[user.role],
  });
  return user;
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const p = verify(token);
  if (!p) return null;
  const u = read().users.find((x) => x.id === p.uid);
  if (!u || u.status !== "active") return null; // disabled accounts revoked immediately
  return u;
}

/** Server-side authorization for every protected operation (PRD §13.1). */
export async function requireRole(...roles: Role[]): Promise<User> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Sign in required");
  if (roles.length && !roles.includes(u.role)) throw new HttpError(403, "Not permitted");
  return u;
}

export const isMerchantRole = (r: Role) => r === "merchant_operator" || r === "merchant_manager";
