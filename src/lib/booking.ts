import { db } from "@/db";
import {
  services,
  barbers,
  barberServices,
  shopHolidays,
  barberDaysOff,
  bookings,
  notifications,
  users,
} from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { getSettings } from "./seed";
import {
  todayBangkok,
  weekdayOf,
  timeToMin,
  minToTime,
  isPastSlot,
  diffDays,
} from "./time";

export type Slot = { time: string; endTime: string; available: boolean; reason?: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

async function overlaps(client: any, barberId: string, date: string, start: string, end: string, excludeId?: string) {
  const rows = await client
    .select()
    .from(bookings)
    .where(and(eq(bookings.barberId, barberId), eq(bookings.bookingDate, date)));
  return rows.some(
    (b: any) =>
      b.id !== excludeId &&
      b.status !== "cancelled" &&
      b.status !== "no_show" &&
      b.startTime < end &&
      b.endTime > start
  );
}

/**
 * Booking Engine — ตรวจความว่างแบบเดียวกับที่ใช้ทั้งตอนแสดง slot และตอนยืนยันจอง (ใน transaction)
 * barberId = "any" หมายถึงช่างคนใดก็ได้ที่ว่าง
 */
export async function validateSlot(opts: {
  client?: any;
  date: string;
  time: string;
  serviceId: string;
  barberId: string;
  excludeBookingId?: string;
}): Promise<
  | { ok: true; barber: any; service: any; endTime: string; settings: any }
  | { ok: false; error: string }
> {
  const client = opts.client || db;
  const { date, time, serviceId, barberId, excludeBookingId } = opts;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return { ok: false, error: "รูปแบบวันที่ไม่ถูกต้อง" };
  if (!/^\d{2}:\d{2}$/.test(time || "")) return { ok: false, error: "รูปแบบเวลาไม่ถูกต้อง" };

  const settings = await getSettings();
  const today = todayBangkok();
  if (date < today) return { ok: false, error: "ไม่สามารถจองเวลาที่ผ่านมาแล้วได้" };
  if (diffDays(date, today) > (settings.advanceDays || 30))
    return { ok: false, error: `จองล่วงหน้าได้สูงสุด ${settings.advanceDays} วัน` };
  if ((settings.closedWeekdays || []).includes(weekdayOf(date)))
    return { ok: false, error: "ร้านหยุดในวันนี้ กรุณาเลือกวันอื่น" };

  const hol = await client.select().from(shopHolidays).where(eq(shopHolidays.holidayDate, date)).limit(1);
  if (hol.length) return { ok: false, error: `ร้านหยุดพิเศษ: ${hol[0].name}` };

  const svcRows = await client.select().from(services).where(eq(services.id, serviceId)).limit(1);
  const service = svcRows[0];
  if (!service || !service.isActive) return { ok: false, error: "ไม่พบบริการนี้ หรือบริการปิดให้บริการแล้ว" };

  const startMin = timeToMin(time);
  const endMin = startMin + service.durationMin;
  const endTime = minToTime(endMin);
  if (startMin < timeToMin(settings.openTime) || endMin > timeToMin(settings.closeTime))
    return { ok: false, error: `ช่วงเวลานี้อยู่นอกเวลาให้บริการ (${settings.openTime}–${settings.closeTime} น.)` };

  if (isPastSlot(date, time)) return { ok: false, error: "เวลานี้ผ่านไปแล้ว กรุณาเลือกเวลาถัดไป" };

  // ความจุรวมต่อวัน
  const dayRows = await client
    .select()
    .from(bookings)
    .where(eq(bookings.bookingDate, date));
  const activeDay = dayRows.filter(
    (b: any) => b.status !== "cancelled" && b.id !== excludeBookingId
  );
  if (activeDay.length >= (settings.maxBookingsPerDay || 40))
    return { ok: false, error: "วันนี้คิวเต็มแล้ว กรุณาเลือกวันอื่น" };

  // รายชื่อช่างที่ทำบริการนี้ได้
  const rels = await client
    .select()
    .from(barberServices)
    .where(eq(barberServices.serviceId, serviceId));
  let candidateBarberIds = rels.map((r: any) => r.barberId);
  const allBarbers = await client.select().from(barbers).where(eq(barbers.isActive, true));
  if (!candidateBarberIds.length) candidateBarberIds = allBarbers.map((b: any) => b.id);

  let barber: any = null;
  if (barberId && barberId !== "any") {
    barber = allBarbers.find((b: any) => b.id === barberId) || null;
    if (!barber) return { ok: false, error: "ไม่พบช่างทำผมที่เลือก หรือช่างหยุดรับคิวแล้ว" };
    if (!candidateBarberIds.includes(barberId))
      return { ok: false, error: "ช่างท่านนี้ไม่ได้ให้บริการนี้ กรุณาเลือกช่างท่านอื่น" };
    const off = await client
      .select()
      .from(barberDaysOff)
      .where(and(eq(barberDaysOff.barberId, barberId), eq(barberDaysOff.offDate, date)))
      .limit(1);
    if (off.length) return { ok: false, error: `${barber.name} หยุดในวันนี้ กรุณาเลือกวันหรือช่างอื่น` };
    if (await overlaps(client, barberId, date, time, endTime, excludeBookingId))
      return { ok: false, error: "ช่วงเวลานี้ของช่างท่านนี้ถูกจองแล้ว กรุณาเลือกเวลาอื่น" };
  } else {
    // any: หาช่างคนแรกที่ว่างจริง
    for (const b of allBarbers.filter((x: any) => candidateBarberIds.includes(x.id))) {
      const off = await client
        .select()
        .from(barberDaysOff)
        .where(and(eq(barberDaysOff.barberId, b.id), eq(barberDaysOff.offDate, date)))
        .limit(1);
      if (off.length) continue;
      if (!(await overlaps(client, b.id, date, time, endTime, excludeBookingId))) {
        barber = b;
        break;
      }
    }
    if (!barber) return { ok: false, error: "ช่วงเวลานี้ช่างทุกท่านไม่ว่าง กรุณาเลือกเวลาอื่น" };
  }

  return { ok: true, barber, service, endTime, settings };
}

export async function generateSlots(opts: {
  date: string;
  serviceId?: string;
  barberId?: string;
}): Promise<{ slots: Slot[]; closedReason?: string; settings: any; service?: any }> {
  const settings = await getSettings();
  const duration = 60;
  let service: any = null;
  if (opts.serviceId) {
    const rows = await db.select().from(services).where(eq(services.id, opts.serviceId)).limit(1);
    service = rows[0] || null;
  }
  const dur = service?.durationMin || duration;
  const date = opts.date || todayBangkok();

  if ((settings.closedWeekdays || []).includes(weekdayOf(date)))
    return { slots: [], closedReason: "ร้านหยุดในวันนี้", settings, service };
  const hol = await db.select().from(shopHolidays).where(eq(shopHolidays.holidayDate, date)).limit(1);
  if (hol.length) return { slots: [], closedReason: `ร้านหยุดพิเศษ: ${hol[0].name}`, settings, service };

  const interval = settings.slotIntervalMin || 30;
  const start = timeToMin(settings.openTime);
  const end = timeToMin(settings.closeTime);
  const slots: Slot[] = [];
  for (let m = start; m + dur <= end; m += interval) {
    slots.push({ time: minToTime(m), endTime: minToTime(m + dur), available: true });
  }
  if (!slots.length || !service) return { slots, settings, service };

  // สถานะรายช่าง
  const rels = service
    ? await db.select().from(barberServices).where(eq(barberServices.serviceId, service.id))
    : [];
  let candidateIds = rels.map((r) => r.barberId);
  const allBarbers = await db.select().from(barbers).where(eq(barbers.isActive, true));
  if (!candidateIds.length) candidateIds = allBarbers.map((b) => b.id);
  const targetBarbers = opts.barberId && opts.barberId !== "any"
    ? allBarbers.filter((b) => b.id === opts.barberId)
    : allBarbers.filter((b) => candidateIds.includes(b.id));

  const offs = targetBarbers.length
    ? await db.select().from(barberDaysOff).where(
        and(inArray(barberDaysOff.barberId, targetBarbers.map((b) => b.id)), eq(barberDaysOff.offDate, date))
      )
    : [];
  const offIds = new Set(offs.map((o) => o.barberId));
  const dayBookings = await db
    .select()
    .from(bookings)
    .where(eq(bookings.bookingDate, date));
  const activeDay = dayBookings.filter((b) => b.status !== "cancelled" && b.status !== "no_show");

  for (const s of slots) {
    if (isPastSlot(date, s.time)) {
      s.available = false;
      s.reason = "ผ่านไปแล้ว";
      continue;
    }
    if (activeDay.length >= (settings.maxBookingsPerDay || 40)) {
      s.available = false;
      s.reason = "คิววันนี้เต็ม";
      continue;
    }
    const anyFree = targetBarbers.some((b) => {
      if (offIds.has(b.id)) return false;
      return !activeDay.some(
        (bk) => bk.barberId === b.id && bk.startTime < s.endTime && bk.endTime > s.time
      );
    });
    if (!anyFree) {
      s.available = false;
      s.reason = offIds.size === targetBarbers.length && targetBarbers.length ? "ช่างหยุดวันนี้" : "ไม่ว่าง";
    }
  }
  return { slots, settings, service };
}

export function genBookingCode() {
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `MN${rnd}${Date.now().toString().slice(-4)}`;
}

export async function notifyAdmins(tx: any, bookingId: string, title: string, message: string, type: string) {
  const admins = await tx.select().from(users).where(eq(users.role, "admin"));
  if (!admins.length) return;
  await tx.insert(notifications).values(
    admins.map((a: any) => ({ userId: a.id, bookingId, type, title, message }))
  );
}

export async function notifyUser(tx: any, userId: string | null, bookingId: string, title: string, message: string, type: string) {
  if (!userId) return;
  await tx.insert(notifications).values({ userId, bookingId, type, title, message });
}
