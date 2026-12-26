import { getBaseUrl, getCurrentUser } from "@/lib/auth";
import { providerStatusList } from "@/lib/oauth";
import { smtpConfigured, smsServiceConfigured } from "@/lib/otp";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/providers
 * - ปกติ: คืนสถานะเปิด/ปิดของแต่ละช่องทางให้หน้า Login แสดงปุ่มได้ถูกต้อง
 * - ?admin=1 (เฉพาะแอดมิน): เพิ่ม redirect URI ที่ต้องไปลงทะเบียน และสถานะ SMTP/SMS
 */
export async function GET(req: Request) {
  await ensureSeed();
  const baseUrl = getBaseUrl(req);
  const providers = providerStatusList(baseUrl);
  const url = new URL(req.url);
  const wantsAdmin = url.searchParams.get("admin") === "1";

  if (wantsAdmin) {
    const me = await getCurrentUser();
    if (!me || me.role !== "admin")
      return Response.json({ error: "เฉพาะแอดมินเท่านั้น" }, { status: 403 });
    return Response.json({
      providers,
      smtpConfigured: smtpConfigured(),
      smsConfigured: smsServiceConfigured(),
      emailOtpAvailable: smtpConfigured() || process.env.NODE_ENV !== "production" || process.env.LOG_OTP_CODE === "true",
      phoneOtpAvailable: smsServiceConfigured() || process.env.NODE_ENV !== "production" || process.env.LOG_OTP_CODE === "true",
    });
  }

  return Response.json({
    providers: providers.map((p) => ({ id: p.id, label: p.label, configured: p.configured })),
  });
}
