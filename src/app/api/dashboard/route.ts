import { db } from "@/db";
import { bookings, users, services, barbers, shopHolidays, barberDaysOff } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { todayBangkok, monthKey, nowTimeBangkok } from "@/lib/time";
import { getSettings } from "@/lib/seed";
import { generateSlots } from "@/lib/booking";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try { await requireAdmin(); } catch (e) { return authErrorResponse(e); }
  const url = new URL(req.url);
  const date = url.searchParams.get("date") || todayBangkok();
  const mk = monthKey(date);
  const settings = await getSettings();

  const all = await db.select().from(bookings).orderBy(asc(bookings.startTime));
  const isCancelled = (b: any) => b.status === "cancelled";
  const todayStr = todayBangkok();
  const nowT = nowTimeBangkok();

  const todayBookings = all.filter((b) => b.bookingDate === todayStr && !isCancelled(b));
  const completedToday = todayBookings.filter((b) => b.status === "completed");
  const upcomingToday = todayBookings.filter(
    (b) => b.status === "confirmed" && (b.bookingDate > todayStr || b.startTime > nowT)
  );
  const monthBookings = all.filter((b) => b.bookingDate.startsWith(mk) && !isCancelled(b));
  const revenueToday = completedToday.reduce((s, b) => s + b.priceSnapshot, 0);
  const revenueMonth = monthBookings.filter((b) => b.status === "completed").reduce((s, b) => s + b.priceSnapshot, 0);

  // ปฏิทินเดือน: จำนวนคิวต่อวัน
  const byDate: Record<string, number> = {};
  for (const b of monthBookings) byDate[b.bookingDate] = (byDate[b.bookingDate] || 0) + 1;

  // คิวของวันที่เลือก (สำหรับปฏิทินรายวัน)
  const selectedBookings = all.filter((b) => b.bookingDate === date);
  const holidays = await db.select().from(shopHolidays).where(eq(shopHolidays.holidayDate, date));
  const offs = await db.select().from(barberDaysOff).where(eq(barberDaysOff.offDate, date));
  const allBarbers = await db.select().from(barbers);
  const allServices = await db.select().from(services);
  const enrich = (b: any) => ({
    ...b,
    serviceName: allServices.find((s) => s.id === b.serviceId)?.name || "-",
    barberName: allBarbers.find((x) => x.id === b.barberId)?.name || "-",
    barberColor: allBarbers.find((x) => x.id === b.barberId)?.color || "#b45309",
  });

  // สถิติรายช่างในเดือนนี้
  const barberStats = allBarbers.map((br) => {
    const list = monthBookings.filter((b) => b.barberId === br.id);
    return {
      ...br,
      bookings: list.length,
      completed: list.filter((b) => b.status === "completed").length,
      revenue: list.filter((b) => b.status === "completed").reduce((s, b) => s + b.priceSnapshot, 0),
    };
  }).sort((a, b) => b.bookings - a.bookings);

  const allUsers = await db.select().from(users);
  const newCustomersMonth = allUsers.filter(
    (u) => u.role === "customer" && new Date(u.createdAt).toISOString().slice(0, 7) === mk
  ).length;

  const upcoming = all
    .filter((b) => b.status === "confirmed" && (b.bookingDate > todayStr || (b.bookingDate === todayStr && b.startTime > nowT)))
    .slice(0, 8)
    .map(enrich);

  // จำนวนช่องเวลาว่างวันนี้โดยรวม (ทุกช่าง)
  const avail = await generateSlots({ date: todayStr, barberId: "any" }).catch(() => null);

  return Response.json({
    date,
    today: todayStr,
    stats: {
      totalToday: todayBookings.length,
      upcomingToday: upcomingToday.length,
      completedToday: completedToday.length,
      revenueToday,
      revenueMonth,
      totalMonth: monthBookings.length,
      newCustomersMonth,
      customersTotal: allUsers.filter((u) => u.role === "customer").length,
      maxPerDay: settings.maxBookingsPerDay,
      freeSlotsToday: avail ? avail.slots.filter((s) => s.available).length : 0,
      totalSlotsToday: avail ? avail.slots.length : 0,
    },
    byDate,
    selectedBookings: selectedBookings.map(enrich),
    isHoliday: holidays.length ? holidays[0].name : null,
    daysOff: offs.map((o) => ({ ...o, barberName: allBarbers.find((b) => b.id === o.barberId)?.name || "-" })),
    barberStats,
    upcoming,
    settings: { openTime: settings.openTime, closeTime: settings.closeTime, closedWeekdays: settings.closedWeekdays },
  });
}
