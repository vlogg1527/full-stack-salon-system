import { db } from "@/db";
import { bookings, services, barbers, notifications } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { validateSlot, notifyAdmins, notifyUser } from "@/lib/booking";
import { formatThaiDate, isPastSlot } from "@/lib/time";

export const dynamic = "force-dynamic";

async function getBooking(id: string) {
  const rows = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  return rows[0] || null;
}

async function enrichOne(row: any) {
  if (!row) return null;
  const [svc] = await db.select().from(services).where(eq(services.id, row.serviceId)).limit(1);
  const [brb] = await db.select().from(barbers).where(eq(barbers.id, row.barberId)).limit(1);
  return { ...row, serviceName: svc?.name || "-", barberName: brb?.name || "-", barberColor: brb?.color || "#b45309" };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const { id } = await params;
  const row = await getBooking(id);
  if (!row) return Response.json({ error: "ไม่พบคิวนี้" }, { status: 404 });
  if (me.role !== "admin" && row.userId !== me.id)
    return Response.json({ error: "ไม่มีสิทธิ์เข้าถึงคิวนี้" }, { status: 403 });
  return Response.json({ booking: await enrichOne(row) });
}

const VALID_STATUS = ["confirmed", "completed", "cancelled", "no_show"];

/** PATCH: แก้ไขโดยแอดมิน (สถานะ/บริการ/ช่าง/วันเวลา/ข้อมูลลูกค้า) */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  if (me.role !== "admin") return Response.json({ error: "เฉพาะแอดมินเท่านั้นที่แก้ไขคิวได้โดยตรง" }, { status: 403 });
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const current = await getBooking(id);
  if (!current) return Response.json({ error: "ไม่พบคิวนี้" }, { status: 404 });

  try {
    const updated = await db.transaction(async (tx) => {
      const patch: any = { updatedAt: new Date() };
      const newDate = b.date !== undefined ? String(b.date) : current.bookingDate;
      const newTime = b.time !== undefined ? String(b.time) : current.startTime;
      const newServiceId = b.serviceId !== undefined ? String(b.serviceId) : current.serviceId;
      const newBarberId = b.barberId !== undefined ? String(b.barberId) : current.barberId;
      const scheduleChanged =
        newDate !== current.bookingDate || newTime !== current.startTime ||
        newServiceId !== current.serviceId || newBarberId !== current.barberId;

      // ถ้ายกเลิกคิวไปแล้ว ห้ามแก้เวลา/บริการ (แก้ได้เฉพาะสถานะคืนเป็นยืนยันแล้วเท่านั้นโดยต้องตรวจเวลาอีกครั้ง)
      if (current.status === "cancelled" && scheduleChanged && b.status !== "confirmed")
        throw new Error("คิวที่ยกเลิกแล้วไม่สามารถแก้ไขเวลาได้ กรุณาสร้างคิวใหม่");

      if (scheduleChanged || (current.status === "cancelled" && b.status === "confirmed")) {
        const check = await validateSlot({
          client: tx, date: newDate, time: newTime, serviceId: newServiceId,
          barberId: newBarberId, excludeBookingId: id,
        });
        if (!check.ok) throw new Error(check.error);
        patch.bookingDate = newDate;
        patch.startTime = newTime;
        patch.endTime = check.endTime;
        patch.serviceId = check.service.id;
        patch.barberId = check.barber.id;
        patch.priceSnapshot = check.service.price;
        patch.durationSnapshot = check.service.durationMin;
      }
      if (b.status !== undefined) {
        if (!VALID_STATUS.includes(b.status)) throw new Error("สถานะไม่ถูกต้อง");
        patch.status = b.status;
      }
      if (b.customerName !== undefined) patch.customerName = String(b.customerName).trim();
      if (b.customerPhone !== undefined) patch.customerPhone = String(b.customerPhone).trim();
      if (b.notes !== undefined) patch.notes = String(b.notes || "");

      const [row] = await tx.update(bookings).set(patch).where(eq(bookings.id, id)).returning();
      return row;
    });
    return Response.json({ booking: await enrichOne(updated) });
  } catch (e: any) {
    return Response.json({ error: e?.message || "แก้ไขคิวไม่สำเร็จ" }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") return Response.json({ error: "เฉพาะแอดมินเท่านั้น" }, { status: 403 });
  const { id } = await params;
  const current = await getBooking(id);
  if (!current) return Response.json({ error: "ไม่พบคิวนี้" }, { status: 404 });
  // ลบจริงเฉพาะคิวที่ยังไม่เคยใช้งานและถูกยกเลิกแล้วเท่านั้น นอกนั้นเปลี่ยนเป็นสถานะยกเลิกเพื่อรักษาประวัติ
  if (current.status === "cancelled") {
    await db.delete(bookings).where(eq(bookings.id, id));
    return Response.json({ ok: true, deleted: true });
  }
  await db.update(bookings).set({ status: "cancelled", updatedAt: new Date() }).where(eq(bookings.id, id));
  return Response.json({ ok: true, deleted: false });
}

/** POST actions: cancel | reschedule (ลูกค้าเจ้าของคิว หรือแอดมิน) */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const action = String(b.action || "");
  const current = await getBooking(id);
  if (!current) return Response.json({ error: "ไม่พบคิวนี้" }, { status: 404 });
  const isOwner = current.userId === me.id;
  const isAdmin = me.role === "admin";
  if (!isOwner && !isAdmin) return Response.json({ error: "ไม่มีสิทธิ์ดำเนินการกับคิวนี้" }, { status: 403 });

  if (action === "cancel") {
    if (current.status === "cancelled") return Response.json({ error: "คิวนี้ถูกยกเลิกไปแล้ว" }, { status: 400 });
    if (current.status === "completed") return Response.json({ error: "คิวที่ใช้บริการแล้วไม่สามารถยกเลิกได้" }, { status: 400 });
    if (!isAdmin && isPastSlot(current.bookingDate, current.startTime))
      return Response.json({ error: "เลยเวลาเริ่มต้นแล้ว ไม่สามารถยกเลิกออนไลน์ได้ กรุณาติดต่อร้าน" }, { status: 400 });
    const [row] = await db.transaction(async (tx) => {
      const [r] = await tx.update(bookings).set({ status: "cancelled", updatedAt: new Date() }).where(eq(bookings.id, id)).returning();
      const msg = `คิว ${current.code} ของ ${current.customerName} ถูกยกเลิก (${formatThaiDate(current.bookingDate)} ${current.startTime} น.)`;
      await notifyAdmins(tx, id, "มีการยกเลิกคิว", msg, "booking_cancelled");
      if (!isAdmin) await notifyUser(tx, current.userId, id, "ยกเลิกคิวเรียบร้อย", `คิว ${current.code} ถูกยกเลิกแล้ว หากต้องการจองใหม่เลือกเวลาได้ที่หน้า "จองคิว"`, "booking_cancelled");
      return [r];
    });
    return Response.json({ booking: await enrichOne(row) });
  }

  if (action === "reschedule") {
    const date = String(b.date || "");
    const time = String(b.time || "");
    const barberId = String(b.barberId || current.barberId);
    if (!date || !time) return Response.json({ error: "กรุณาเลือกวันและเวลาใหม่" }, { status: 400 });
    if (current.status !== "confirmed")
      return Response.json({ error: "คิวนี้ไม่อยู่ในสถานะยืนยันแล้ว ไม่สามารถเลื่อนได้" }, { status: 400 });
    try {
      const row = await db.transaction(async (tx) => {
        const check = await validateSlot({ client: tx, date, time, serviceId: current.serviceId, barberId, excludeBookingId: id });
        if (!check.ok) throw new Error(check.error);
        const [r] = await tx
          .update(bookings)
          .set({ bookingDate: date, startTime: time, endTime: check.endTime, barberId: check.barber.id, status: "confirmed", updatedAt: new Date() })
          .where(eq(bookings.id, id))
          .returning();
        const msg = `คิว ${current.code} ของ ${current.customerName} เลื่อนเป็น ${formatThaiDate(date)} เวลา ${time}–${check.endTime} น. กับ ${check.barber.name}`;
        await notifyAdmins(tx, id, "มีการเลื่อนคิว", msg, "booking_rescheduled");
        if (!isAdmin) await notifyUser(tx, current.userId, id, "เลื่อนคิวเรียบร้อย", msg, "booking_rescheduled");
        return r;
      });
      return Response.json({ booking: await enrichOne(row) });
    } catch (e: any) {
      return Response.json({ error: e?.message || "เลื่อนคิวไม่สำเร็จ" }, { status: 409 });
    }
  }

  return Response.json({ error: "คำสั่งไม่ถูกต้อง" }, { status: 400 });
}
