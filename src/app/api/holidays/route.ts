import { db } from "@/db";
import { shopHolidays, barberDaysOff, barbers } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { todayBangkok } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  const holidays = await db.select().from(shopHolidays).orderBy(desc(shopHolidays.holidayDate));
  const offs = await db.select().from(barberDaysOff).orderBy(desc(barberDaysOff.offDate));
  const allBarbers = await db.select().from(barbers);
  const nameOf = (id: string) => allBarbers.find((b) => b.id === id)?.name || "-";
  return Response.json({
    holidays,
    daysOff: offs.map((o) => ({ ...o, barberName: nameOf(o.barberId) })),
  });
}

export async function POST(req: Request) {
  try { await requireAdmin(); } catch (e) { return authErrorResponse(e); }
  const b = await req.json().catch(() => ({}));
  const type = String(b.type || "shop"); // shop | barber
  const date = String(b.date || todayBangkok());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: "รูปแบบวันที่ไม่ถูกต้อง" }, { status: 400 });

  if (type === "shop") {
    const [row] = await db
      .insert(shopHolidays)
      .values({ holidayDate: date, name: String(b.name || "วันหยุดร้าน") })
      .onConflictDoUpdate({ target: shopHolidays.holidayDate, set: { name: String(b.name || "วันหยุดร้าน") } })
      .returning();
    return Response.json({ holiday: row });
  }
  const barberId = String(b.barberId || "");
  if (!barberId) return Response.json({ error: "กรุณาเลือกช่าง" }, { status: 400 });
  const [row] = await db
    .insert(barberDaysOff)
    .values({ barberId, offDate: date, reason: String(b.reason || "หยุดพัก") })
    .onConflictDoUpdate({ target: [barberDaysOff.barberId, barberDaysOff.offDate], set: { reason: String(b.reason || "หยุดพัก") } })
    .returning();
  return Response.json({ dayOff: row });
}

export async function DELETE(req: Request) {
  try { await requireAdmin(); } catch (e) { return authErrorResponse(e); }
  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const id = url.searchParams.get("id");
  if (!id) return Response.json({ error: "ไม่ระบุรายการที่ต้องการลบ" }, { status: 400 });
  if (type === "barber") await db.delete(barberDaysOff).where(eq(barberDaysOff.id, id));
  else await db.delete(shopHolidays).where(eq(shopHolidays.id, id));
  return Response.json({ ok: true });
}
