import { db } from "@/db";
import { users, oauthAccounts } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { labelForProvider } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/** POST /api/auth/unlink { provider } — ยกเลิกการเชื่อมบัญชีช่องทางนั้น (ห้ามตัดช่องทางสุดท้าย) */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const provider = String(b.provider || "");
  if (!provider) return Response.json({ error: "ไม่ระบุผู้ให้บริการ" }, { status: 400 });

  const linked = await db.select().from(oauthAccounts).where(eq(oauthAccounts.userId, me.id));
  const target = linked.find((a) => a.provider === provider);
  if (!target) return Response.json({ error: "บัญชีนี้ไม่ได้เชื่อมกับผู้ให้บริการดังกล่าว" }, { status: 404 });

  const hasPassword = me.hasPassword;
  const otpOnly = me.authProvider === "otp-email" || me.authProvider === "otp-phone";
  const remainingMethods = (hasPassword ? 1 : 0) + (otpOnly ? 1 : 0) + linked.length;
  if (remainingMethods - 1 < 1)
    return Response.json(
      { error: "ไม่สามารถยกเลิกช่องทางสุดท้ายได้ กรุณาตั้งรหัสผ่าน หรือเชื่อมช่องทางอื่นก่อนยกเลิกช่องทางนี้" },
      { status: 400 }
    );

  await db
    .delete(oauthAccounts)
    .where(and(eq(oauthAccounts.userId, me.id), eq(oauthAccounts.provider, provider)));
  await db.update(users).set({ updatedAt: new Date() }).where(eq(users.id, me.id));
  return Response.json({ ok: true, message: `ยกเลิกการเชื่อม ${labelForProvider(provider)} เรียบร้อย` });
}
