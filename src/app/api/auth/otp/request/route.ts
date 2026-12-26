import { requestOtp, normalizeEmail, isValidEmail, normalizeThaiPhone } from "@/lib/otp";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/** POST /api/auth/otp/request { channel: "email"|"phone", destination, name? } */
export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json().catch(() => ({}));
  const channel = b.channel === "phone" ? "phone" : "email";
  const raw = String(b.destination || "");
  const name = String(b.name || "").trim().slice(0, 100);

  let destination: string;
  if (channel === "email") {
    destination = normalizeEmail(raw);
    if (!isValidEmail(destination)) return Response.json({ error: "รูปแบบอีเมลไม่ถูกต้อง" }, { status: 400 });
  } else {
    const normalized = normalizeThaiPhone(raw);
    if (!normalized) return Response.json({ error: "เบอร์โทรศัพท์ไม่ถูกต้อง (กรอกเบอร์มือถือ 10 หลัก เช่น 0812345678)" }, { status: 400 });
    destination = normalized;
  }

  try {
    const result = await requestOtp({ channel, destination, purpose: "login", name });
    return Response.json({ ok: true, channel, destination, expiresInSec: result.expiresInSec });
  } catch (e: any) {
    const msg = e?.message || "ส่งรหัสไม่สำเร็จ";
    const status = /รอ|เกิน/.test(msg) ? 429 : /ยังไม่ได้ถูกตั้งค่า/.test(msg) ? 503 : 400;
    return Response.json({ error: msg }, { status });
  }
}
