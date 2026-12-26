import { cookies } from "next/headers";
import crypto from "crypto";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

const COOKIE = "mane_token";
const SECRET = process.env.AUTH_SECRET || "mane-studio-dev-secret-change-me";

// ---------- Password hashing (scrypt, ไม่ต้องพึ่ง native dep) ----------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  try {
    const [salt, hash] = stored.split(":");
    const candidate = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(candidate, "hex"));
  } catch {
    return false;
  }
}

// ---------- Signed token (HMAC) เก็บใน httpOnly cookie ----------
function b64url(buf: Buffer | string) {
  return Buffer.from(buf as any).toString("base64url");
}

export function signToken(payload: Record<string, any>, expiresInSec = 7 * 24 * 3600): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + expiresInSec })
  );
  const sig = crypto.createHmac("sha256", SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token: string): any | null {
  try {
    const [header, body, sig] = token.split(".");
    const expected = crypto.createHmac("sha256", SECRET).update(`${header}.${body}`).digest("base64url");
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setAuthCookie(user: { id: string; email: string | null; role: string; name: string }) {
  const token = signToken({ sub: user.id, email: user.email || "", role: user.role, name: user.name });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 3600,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearAuthCookie() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export type AuthUser = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  isActive: boolean;
  avatarUrl: string | null;
  emailVerified: boolean;
  authProvider: string;
  hasPassword: boolean;
};

export async function getCurrentUser(): Promise<AuthUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload?.sub) return null;
  const rows = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
  const u = rows[0];
  if (!u || !u.isActive) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    isActive: u.isActive,
    avatarUrl: u.avatarUrl || "",
    emailVerified: !!u.emailVerified,
    authProvider: u.authProvider || "email",
    hasPassword: !!u.passwordHash,
  };
}

export async function requireUser(): Promise<AuthUser> {
  const u = await getCurrentUser();
  if (!u) throw new Error("UNAUTHORIZED");
  return u;
}

export async function requireAdmin(): Promise<AuthUser> {
  const u = await requireUser();
  if (u.role !== "admin") throw new Error("FORBIDDEN");
  return u;
}

export function authErrorResponse(e: unknown): Response {
  const msg = e instanceof Error ? e.message : "ERROR";
  if (msg === "UNAUTHORIZED")
    return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  if (msg === "FORBIDDEN")
    return Response.json({ error: "ไม่มีสิทธิ์เข้าถึง (เฉพาะเจ้าของร้าน/แอดมิน)" }, { status: 403 });
  return Response.json({ error: "เกิดข้อพลาดในการยืนยันตัวตน" }, { status: 500 });
}

export const publicUser = (u: AuthUser) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  avatarUrl: u.avatarUrl || "",
  emailVerified: !!u.emailVerified,
  authProvider: u.authProvider || "email",
  hasPassword: !!u.hasPassword,
});

/** ป้องกัน Open Redirect: อนุญาตเฉพาะ path ภายในเว็บเท่านั้น */
export function sanitizeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  let decoded = next;
  try { decoded = decodeURIComponent(next); } catch {}
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(decoded)) return fallback;
  return decoded;
}

/** หา base URL สาธารณะของเว็บจาก request (รองรับหลัง proxy) สำหรับสร้าง redirect_uri ของ OAuth */
export function getBaseUrl(req: Request): string {
  const url = new URL(req.url);
  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const host = forwardedHost || url.host;
  const proto = forwardedProto?.split(",")[0] || url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export async function touchLogin(userId: string) {
  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));
}

// ---------- ป้องกันการเดารหัสผ่าน (Brute-force) ----------
// เก็บสถิติในหน่วยความจำของเซิร์ฟเวอร์ (เหมาะกับการรันหลายขั้นตอนเดียว)
// ผิดติดกัน 8 ครั้งใน 15 นาที → ล็อกชั่วคราว 15 นาที
const MAX_FAILURES = 8;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; first: number; lockedUntil: number }>();

export function clientKeyFrom(req: Request, extra = ""): string {
  const fwd = req.headers.get("x-forwarded-for") || "";
  const ip = fwd.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return `${ip}|${extra.toLowerCase()}`;
}

export function checkLoginThrottle(key: string): { ok: boolean; retryAfterSec: number } {
  const rec = failures.get(key);
  if (!rec) return { ok: true, retryAfterSec: 0 };
  const now = Date.now();
  if (rec.lockedUntil > now) return { ok: false, retryAfterSec: Math.ceil((rec.lockedUntil - now) / 1000) };
  if (now - rec.first > WINDOW_MS) {
    failures.delete(key);
    return { ok: true, retryAfterSec: 0 };
  }
  return { ok: true, retryAfterSec: 0 };
}

export function recordLoginFailure(key: string): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const rec = failures.get(key);
  if (!rec || now - rec.first > WINDOW_MS) {
    failures.set(key, { count: 1, first: now, lockedUntil: 0 });
    return { locked: false, retryAfterSec: 0 };
  }
  rec.count += 1;
  if (rec.count >= MAX_FAILURES) {
    rec.lockedUntil = now + LOCK_MS;
    return { locked: true, retryAfterSec: Math.ceil(LOCK_MS / 1000) };
  }
  return { locked: false, retryAfterSec: 0 };
}

export function clearLoginFailures(key: string) {
  failures.delete(key);
}
