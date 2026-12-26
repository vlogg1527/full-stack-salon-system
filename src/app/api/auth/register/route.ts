import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, setAuthCookie, publicUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { toAuthUser } from "../login/route";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureSeed();
  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const password = String(body.password || "");
  if (!name) return Response.json({ error: "กรุณากรอกชื่อ" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "รูปแบบอีเมลไม่ถูกต้อง" }, { status: 400 });
  if (!phone) return Response.json({ error: "กรุณากรอกเบอร์โทรศัพท์" }, { status: 400 });
  if (password.length < 6) return Response.json({ error: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" }, { status: 400 });

  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length) {
    if (!existing[0].passwordHash)
      return Response.json(
        { error: "อีเมลนี้เชื่อมกับบัญชีที่เข้าสู่ระบบด้วย Google/LINE/ช่องทางอื่นไว้แล้ว กรุณากดปุ่มเข้าสู่ระบบด้วยช่องทางนั้น หรือใช้รหัส OTP ทางอีเมลแทน" },
        { status: 409 }
      );
    return Response.json({ error: "อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ" }, { status: 409 });
  }

  const [u] = await db
    .insert(users)
    .values({ name, email, phone, passwordHash: hashPassword(password), role: "customer", emailVerified: false, authProvider: "email" })
    .returning();
  await setAuthCookie({ id: u.id, email: u.email, role: u.role, name: u.name });
  return Response.json({ user: publicUser(toAuthUser(u)) });
}
