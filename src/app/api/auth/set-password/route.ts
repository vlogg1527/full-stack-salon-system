import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/set-password { password, currentPassword? }
 * - ผู้ใช้ที่มีรหัสผ่านอยู่แล้วต้องยืนยันรหัสปัจจุบันก่อนเปลี่ยน
 * - ผู้ใช้ OAuth/OTP ล้วน (ยังไม่มีรหัสผ่าน) ตั้งรหัสได้ทันทีขณะเข้าสู่ระบบอยู่
 */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const password = String(b.password || "");
  if (password.length < 6) return Response.json({ error: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" }, { status: 400 });

  const rows = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  const u = rows[0];
  if (!u) return Response.json({ error: "ไม่พบบัญชีผู้ใช้" }, { status: 404 });

  if (u.passwordHash) {
    const current = String(b.currentPassword || "");
    if (!current) return Response.json({ error: "กรุณากรอกรหัสผ่านปัจจุบันเพื่อยืนยันตัวตน" }, { status: 400 });
    if (!verifyPassword(current, u.passwordHash)) return Response.json({ error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" }, { status: 400 });
  }

  await db.update(users).set({ passwordHash: hashPassword(password), updatedAt: new Date() }).where(eq(users.id, u.id));
  return Response.json({ ok: true });
}
