import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyOtp, normalizeEmail, isValidEmail, findUserByEmail } from "@/lib/otp";
import { hashPassword, setAuthCookie } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/** POST /api/auth/reset { email, code, newPassword } */
export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json().catch(() => ({}));
  const email = normalizeEmail(String(b.email || ""));
  const code = String(b.code || "");
  const newPassword = String(b.newPassword || "");
  if (!isValidEmail(email)) return Response.json({ error: "รูปแบบอีเมลไม่ถูกต้อง" }, { status: 400 });
  if (newPassword.length < 6) return Response.json({ error: "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร" }, { status: 400 });

  const user = await findUserByEmail(email);
  if (!user) return Response.json({ error: "ไม่พบรหัสที่ถูกต้อง กรุณาขอรหัสใหม่อีกครั้ง" }, { status: 400 });
  if (!user.isActive) return Response.json({ error: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อร้าน" }, { status: 403 });

  const check = await verifyOtp({ channel: "email", destination: email, purpose: "reset", code });
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });

  await db
    .update(users)
    .set({ passwordHash: hashPassword(newPassword), emailVerified: true, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  // เข้าสู่ระบบให้ทันทีหลังตั้งรหัสผ่านสำเร็จ
  await setAuthCookie({ id: user.id, email: user.email, role: user.role, name: user.name });
  return Response.json({ ok: true, role: user.role });
}
