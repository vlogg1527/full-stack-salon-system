import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  verifyPassword, setAuthCookie, publicUser, touchLogin, type AuthUser,
  clientKeyFrom, checkLoginThrottle, recordLoginFailure, clearLoginFailures,
} from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export function toAuthUser(u: typeof users.$inferSelect): AuthUser {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, isActive: u.isActive,
    avatarUrl: u.avatarUrl || "", emailVerified: !!u.emailVerified,
    authProvider: u.authProvider || "email", hasPassword: !!u.passwordHash,
  };
}

export async function POST(req: Request) {
  await ensureSeed();
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!email || !password) return Response.json({ error: "กรุณากรอกอีเมลและรหัสผ่าน" }, { status: 400 });

  // ป้องกันการเดา/ยิง brute-force ที่อีเมลเดียวกันจากหมายเลข IP เดียวกัน
  const throttleKey = clientKeyFrom(req, email);
  const throttle = checkLoginThrottle(throttleKey);
  if (!throttle.ok)
    return Response.json(
      { error: `พยายามเข้าสู่ระบบผิดพลาดหลายครั้งเกินไป กรุณาลองใหม่ใน ${Math.ceil(throttle.retryAfterSec / 60)} นาที หรือกด "ลืมรหัสผ่าน" เพื่อรับรหัสตั้งรหัสใหม่` },
      { status: 429 }
    );

  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const u = rows[0];
  if (!u) {
    recordLoginFailure(throttleKey);
    return Response.json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" }, { status: 401 });
  }
  if (!u.isActive) return Response.json({ error: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อร้าน" }, { status: 403 });
  if (!u.passwordHash) {
    const label: Record<string, string> = { google: "Google", line: "LINE", facebook: "Facebook", apple: "Apple", github: "GitHub", "otp-email": "OTP ทางอีเมล", "otp-phone": "OTP ทางโทรศัพท์" };
    const via = label[u.authProvider] || "ช่องทางอื่น";
    return Response.json(
      { error: `บัญชีนี้สมัครด้วย${via} (ไม่มีรหัสผ่านในระบบ) กรุณากดปุ่มเข้าสู่ระบบด้วย${via} หรือใช้ "รหัส OTP" ทางอีเมล แล้วตั้งรหัสผ่านภายหลังได้ที่หน้าบัญชีของฉัน` },
      { status: 401 }
    );
  }
  if (!verifyPassword(password, u.passwordHash)) {
    const res = recordLoginFailure(throttleKey);
    return Response.json(
      {
        error: res.locked
          ? "พยายามเข้าสู่ระบบผิดพลาดหลายครั้งเกินไป บัญชีนี้ถูกล็อกชั่วคราว 15 นาที กรุณากด “ลืมรหัสผ่าน” หรือลองใหม่ในภายหลัง"
          : "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
      },
      { status: res.locked ? 429 : 401 }
    );
  }

  clearLoginFailures(throttleKey);
  await setAuthCookie({ id: u.id, email: u.email, role: u.role, name: u.name });
  await touchLogin(u.id);
  return Response.json({ user: publicUser(toAuthUser(u)) });
}
