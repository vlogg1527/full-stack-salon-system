import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { normalizeThaiPhone } from "@/lib/otp";
import { toAuthUser } from "../login/route";

export const dynamic = "force-dynamic";

/** PATCH /api/auth/profile { name?, phone? } — แก้ไขชื่อ/เบอร์โทรของตนเอง (ผู้ใช้ LINE/OTP ที่ยังไม่มีเบอร์จะเติมได้ที่นี่) */
export async function PATCH(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const patch: any = { updatedAt: new Date() };

  if (b.name !== undefined) {
    const name = String(b.name).trim();
    if (!name) return Response.json({ error: "ชื่อต้องไม่ว่าง" }, { status: 400 });
    patch.name = name.slice(0, 100);
  }
  if (b.phone !== undefined) {
    const raw = String(b.phone).trim();
    if (raw) {
      const normalized = normalizeThaiPhone(raw);
      if (!normalized) return Response.json({ error: "เบอร์โทรศัพท์ไม่ถูกต้อง (กรอกเบอร์มือถือ 10 หลัก)" }, { status: 400 });
      patch.phone = normalized;
    } else {
      patch.phone = "";
    }
  }

  const [row] = await db.update(users).set(patch).where(eq(users.id, me.id)).returning();
  if (!row) return Response.json({ error: "ไม่พบบัญชีผู้ใช้" }, { status: 404 });
  return Response.json({ user: publicUser(toAuthUser(row)) });
}
