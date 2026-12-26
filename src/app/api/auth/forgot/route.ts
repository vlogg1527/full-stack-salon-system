import { requestOtp, normalizeEmail, isValidEmail, findUserByEmail } from "@/lib/otp";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/forgot { email }
 * ตอบสำเร็จเสมอ (กันการเดาว่าอีเมลไหนมีบัญชี) แต่ส่งรหัสเฉพาะเมื่อมีผู้ใช้ที่มีอีเมลนี้จริง
 */
export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json().catch(() => ({}));
  const email = normalizeEmail(String(b.email || ""));
  if (!isValidEmail(email)) return Response.json({ error: "รูปแบบอีเมลไม่ถูกต้อง" }, { status: 400 });

  const genericOk = { ok: true, message: "หากอีเมลนี้มีบัญชีในระบบ เราได้ส่งรหัสตั้งรหัสผ่านใหม่ไปยังอีเมลของคุณแล้ว (รหัสมีอายุ 5 นาที)" };

  const user = await findUserByEmail(email);
  if (!user) return Response.json(genericOk);

  try {
    await requestOtp({ channel: "email", destination: email, purpose: "reset" });
  } catch (e: any) {
    // ไม่เปิดเผยรายละเอียดการส่ง (เช่น rate-limit/ช่องทางส่ง) ต่อหน้า forgot เพื่อกันเดาบัญชี
    console.warn("[forgot] send failed:", e?.message);
  }
  return Response.json(genericOk);
}
