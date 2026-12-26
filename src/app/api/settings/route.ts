import { db } from "@/db";
import { shopSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { getSettings } from "@/lib/seed";
import { timeToMin } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSettings();
  return Response.json({ settings: s });
}

export async function PATCH(req: Request) {
  try { await requireAdmin(); } catch (e) { return authErrorResponse(e); }
  const b = await req.json().catch(() => ({}));
  const cur = await getSettings();
  const patch: any = { updatedAt: new Date() };
  if (b.shopName !== undefined) patch.shopName = String(b.shopName || cur.shopName);
  if (b.phone !== undefined) patch.phone = String(b.phone || "");
  if (b.address !== undefined) patch.address = String(b.address || "");
  if (b.openTime !== undefined) patch.openTime = String(b.openTime);
  if (b.closeTime !== undefined) patch.closeTime = String(b.closeTime);
  if (b.slotIntervalMin !== undefined) patch.slotIntervalMin = Math.min(120, Math.max(5, Number(b.slotIntervalMin) || 30));
  if (b.maxBookingsPerDay !== undefined) patch.maxBookingsPerDay = Math.max(1, Number(b.maxBookingsPerDay) || 40);
  if (b.advanceDays !== undefined) patch.advanceDays = Math.max(1, Math.min(180, Number(b.advanceDays) || 30));
  if (Array.isArray(b.closedWeekdays))
    patch.closedWeekdays = [...new Set(b.closedWeekdays.map((n: any) => Number(n)).filter((n: number) => n >= 0 && n <= 6))];

  const open = patch.openTime ?? cur.openTime;
  const close = patch.closeTime ?? cur.closeTime;
  if (!/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close) || timeToMin(open) >= timeToMin(close))
    return Response.json({ error: "เวลาเปิดร้านต้องน้อยกว่าเวลาปิดร้าน" }, { status: 400 });

  const rows = await db.update(shopSettings).set(patch).where(eq(shopSettings.id, 1)).returning();
  if (!rows.length) {
    const [row] = await db.insert(shopSettings).values({ id: 1, ...patch }).returning().catch(async () => {
      const [r] = await db.insert(shopSettings).values({ id: 1 }).returning();
      return [r];
    });
    return Response.json({ settings: row });
  }
  return Response.json({ settings: rows[0] });
}
