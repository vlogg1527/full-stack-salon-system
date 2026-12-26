import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  verifyOtp, normalizeEmail, isValidEmail, normalizeThaiPhone,
  findUserByEmail, findUserByPhone,
} from "@/lib/otp";
import { setAuthCookie, publicUser, touchLogin } from "@/lib/auth";
import { toAuthUser } from "../../login/route";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/** POST /api/auth/otp/verify { channel, destination, code } — เข้าสู่ระบบหรือสมัครบัญชีใหม่ด้วย OTP อัตโนมัติ */
export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json().catch(() => ({}));
  const channel = b.channel === "phone" ? "phone" : "email";
  const raw = String(b.destination || "");
  const code = String(b.code || "");

  let destination: string;
  if (channel === "email") {
    destination = normalizeEmail(raw);
    if (!isValidEmail(destination)) return Response.json({ error: "รูปแบบอีเมลไม่ถูกต้อง" }, { status: 400 });
  } else {
    const normalized = normalizeThaiPhone(raw);
    if (!normalized) return Response.json({ error: "เบอร์โทรศัพท์ไม่ถูกต้อง" }, { status: 400 });
    destination = normalized;
  }

  const check = await verifyOtp({ channel, destination, purpose: "login", code });
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });

  let user = channel === "email" ? await findUserByEmail(destination) : await findUserByPhone(destination);
  let isNew = false;

  if (!user) {
    const fallbackName =
      channel === "email"
        ? destination.split("@")[0]
        : `ลูกค้า ${destination.slice(-4)}`;
    const displayName = (check.name || "").trim() || fallbackName;
    try {
      const [created] = await db
        .insert(users)
        .values({
          name: displayName,
          email: channel === "email" ? destination : null,
          phone: channel === "phone" ? destination : "",
          passwordHash: null,
          role: "customer",
          isActive: true,
          emailVerified: channel === "email",
          authProvider: channel === "email" ? "otp-email" : "otp-phone",
        })
        .returning();
      user = created;
      isNew = true;
    } catch {
      // ชนข้อมูลพร้อมกัน — ค้นอีกครั้ง
      user = channel === "email" ? await findUserByEmail(destination) : await findUserByPhone(destination);
      if (!user) return Response.json({ error: "สร้างบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" }, { status: 500 });
    }
  }

  if (!user.isActive) return Response.json({ error: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อร้าน" }, { status: 403 });

  // เติมข้อมูลที่ยังว่างจากช่องทางนี้
  const patch: any = { updatedAt: new Date() };
  if (channel === "email") {
    if (!user.email) patch.email = destination;
    patch.emailVerified = true;
  }
  if (channel === "phone" && !user.phone) patch.phone = destination;
  if (check.name && (!user.name || /^ลูกค้า \d{4}$/.test(user.name) || user.name === destination.split("@")[0])) patch.name = check.name;
  if (Object.keys(patch).length > 1) {
    const [updated] = await db.update(users).set(patch).where(eq(users.id, user.id)).returning();
    if (updated) user = updated;
  }

  await setAuthCookie({ id: user.id, email: user.email, role: user.role, name: user.name });
  await touchLogin(user.id);
  return Response.json({ user: publicUser(toAuthUser(user)), isNew });
}
