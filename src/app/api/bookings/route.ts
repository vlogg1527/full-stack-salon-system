import { db } from "@/db";
import { bookings, services, barbers, users, notifications } from "@/db/schema";
import { eq, desc, asc, and, inArray } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { validateSlot, genBookingCode, notifyAdmins } from "@/lib/booking";
import { formatThaiDate } from "@/lib/time";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/** คำนวณลำดับคิวของวัน (นับเฉพาะคิวที่ยืนยันแล้ว และเริ่มก่อนเวลานี้) */
function withQueueNumbers(rows: any[], allRows: any[]) {
  return rows.map((r) => {
    if (r.status !== "confirmed") return { ...r, queueNo: null as number | null };
    const earlier = allRows.filter(
      (x: any) =>
        x.bookingDate === r.bookingDate &&
        x.status === "confirmed" &&
        (x.startTime < r.startTime || (x.startTime === r.startTime && x.code < r.code))
    ).length;
    return { ...r, queueNo: earlier + 1 };
  });
}

async function enrich(rows: any[]) {
  if (!rows.length) return rows;
  const svcIds = [...new Set(rows.map((r) => r.serviceId))];
  const barberIds = [...new Set(rows.map((r) => r.barberId))];
  const svcs = await db.select().from(services).where(svcIds.length ? eq(services.id, svcIds[0]) : eq(services.id, ""));
  const allSvcs = svcIds.length ? await db.select().from(services) : [];
  const allBarbers = barberIds.length ? await db.select().from(barbers) : [];
  void svcs;
  return rows.map((r) => ({
    ...r,
    serviceName: allSvcs.find((s) => s.id === r.serviceId)?.name || "-",
    barberName: allBarbers.find((b) => b.id === r.barberId)?.name || "-",
    barberColor: allBarbers.find((b) => b.id === r.barberId)?.color || "#b45309",
  }));
}

export async function GET(req: Request) {
  await ensureSeed();
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const url = new URL(req.url);
  const isAdmin = me.role === "admin";

  let rows: any[];
  if (isAdmin) {
    const date = url.searchParams.get("date");
    const month = url.searchParams.get("month");
    const status = url.searchParams.get("status");
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    let all = await db.select().from(bookings).orderBy(asc(bookings.bookingDate), asc(bookings.startTime));
    if (date) all = all.filter((b) => b.bookingDate === date);
    else if (month) all = all.filter((b) => b.bookingDate.startsWith(month));
    if (status) all = all.filter((b) => b.status === status);
    if (q)
      all = all.filter(
        (b) =>
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.includes(q) ||
          b.code.toLowerCase().includes(q)
      );
    rows = all;
  } else {
    rows = await db
      .select()
      .from(bookings)
      .where(eq(bookings.userId, me.id))
      .orderBy(desc(bookings.bookingDate), desc(bookings.startTime));
  }
  const enriched = await enrich(rows);
  if (isAdmin) return Response.json({ bookings: enriched });
  // ลูกค้า: คำนวณลำดับคิวของวันจากคิวที่ยืนยันแล้วทั้งหมดในวันเดียวกัน
  const dates = [...new Set(rows.map((r) => r.bookingDate))];
  const sameDay = dates.length
    ? await db.select().from(bookings).where(inArray(bookings.bookingDate, dates))
    : [];
  return Response.json({ bookings: withQueueNumbers(enriched, sameDay) });
}

export async function POST(req: Request) {
  await ensureSeed();
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อนทำการจอง" }, { status: 401 });

  const b = await req.json().catch(() => ({}));
  const serviceId = String(b.serviceId || "");
  const barberId = String(b.barberId || "any");
  const date = String(b.date || "");
  const time = String(b.time || "");
  const customerName = String(b.customerName || me.name).trim();
  const customerPhone = String(b.customerPhone || me.phone || "").trim();
  const notes = String(b.notes || "");
  if (!serviceId) return Response.json({ error: "กรุณาเลือกบริการ" }, { status: 400 });
  if (!date || !time) return Response.json({ error: "กรุณาเลือกวันและเวลา" }, { status: 400 });
  if (!customerName) return Response.json({ error: "กรุณากรอกชื่อผู้จอง" }, { status: 400 });
  if (!/^[0-9+\-\s]{9,15}$/.test(customerPhone))
    return Response.json({ error: "เบอร์โทรศัพท์ไม่ถูกต้อง (กรอกเฉพาะตัวเลขและเครื่องหมาย + -)" }, { status: 400 });

  const isAdminCreatingForOther = me.role === "admin" && b.userId;
  const userId = isAdminCreatingForOther ? String(b.userId) : me.id;

  try {
    const created = await db.transaction(async (tx) => {
      const check = await validateSlot({ client: tx, date, time, serviceId, barberId });
      if (!check.ok) throw new Error(check.error);
      const code = genBookingCode();
      const [row] = await tx
        .insert(bookings)
        .values({
          code,
          userId,
          customerName,
          customerPhone,
          serviceId: check.service.id,
          barberId: check.barber.id,
          bookingDate: date,
          startTime: time,
          endTime: check.endTime,
          priceSnapshot: check.service.price,
          durationSnapshot: check.service.durationMin,
          status: "confirmed",
          notes,
        })
        .returning();
      const msg = `คิวใหม่ ${code} • ${customerName} (${customerPhone}) • ${check.service.name} กับ ${check.barber.name} • ${formatThaiDate(date)} เวลา ${time}–${check.endTime} น.`;
      await notifyAdmins(tx, row.id, "มีคิวจองใหม่", msg, "booking_created");
      if (userId !== me.id) {
        // แอดมินจองแทน — แจ้งลูกค้าด้วย
        await tx.insert(notifications).values({
          userId,
          bookingId: row.id,
          type: "booking_created",
          title: "จองคิวให้แล้ว",
          message: `ร้านจองคิว ${code} ให้คุณแล้ว • ${formatThaiDate(date)} เวลา ${time} น.`,
        });
      }
      return row;
    });
    const [full] = await enrich([created]);
    return Response.json({ booking: full }, { status: 201 });
  } catch (e: any) {
    const msg = e?.message || "เกิดข้อพลาดในการจอง";
    const status = /จองแล้ว|ไม่ว่าง|เต็ม|ผ่านมาแล้ว|หยุด/.test(msg) ? 409 : 400;
    return Response.json({ error: msg }, { status });
  }
}
