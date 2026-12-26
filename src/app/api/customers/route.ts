import { db } from "@/db";
import { bookings, users } from "@/db/schema";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { todayBangkok } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try { await requireAdmin(); } catch (e) { return authErrorResponse(e); }
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();

  const allBookings = await db.select().from(bookings);
  const allUsers = await db.select().from(users);
  const today = todayBangkok();

  // รวมลูกค้าจากบัญชีก่อน แล้วผูกคิวด้วย userId; คิว walk-in รวมตามเบอร์โทร
  const map = new Map<string, any>();
  for (const u of allUsers.filter((x) => x.role === "customer")) {
    map.set(`u:${u.id}`, {
      key: `u:${u.id}`, userId: u.id, name: u.name, email: u.email, phone: u.phone || "",
      isActive: u.isActive, authProvider: u.authProvider, avatarUrl: u.avatarUrl || "",
      createdAt: u.createdAt, bookings: [] as any[],
    });
  }
  for (const b of allBookings) {
    let key: string;
    if (b.userId && map.has(`u:${b.userId}`)) key = `u:${b.userId}`;
    else {
      key = b.customerPhone ? `p:${b.customerPhone}` : `b:${b.id}`;
      if (!map.has(key))
        map.set(key, {
          key, userId: b.userId || null, name: b.customerName, email: "", phone: b.customerPhone,
          isActive: true, authProvider: "walk-in", avatarUrl: "",
          createdAt: b.createdAt, bookings: [],
        });
    }
    map.get(key).bookings.push(b);
  }

  let customers = [...map.values()].map((c) => {
    const sorted = [...c.bookings].sort((a: any, b: any) =>
      `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`)
    );
    const completed = c.bookings.filter((b: any) => b.status === "completed");
    return {
      ...c,
      visitCount: c.bookings.filter((b: any) => b.status !== "cancelled").length,
      completedCount: completed.length,
      totalSpent: completed.reduce((s: number, b: any) => s + b.priceSnapshot, 0),
      upcomingCount: c.bookings.filter((b: any) => b.status === "confirmed" && b.bookingDate >= today).length,
      lastVisit: sorted.length ? sorted[sorted.length - 1] : null,
      nextBooking: c.bookings.filter((b: any) => b.status === "confirmed" && b.bookingDate >= today).sort((a: any, b: any) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`))[0] || null,
    };
  });

  if (q)
    customers = customers.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.phone || "").includes(q) || (c.email || "").toLowerCase().includes(q)
    );
  customers.sort((a, b) => b.visitCount - a.visitCount || String(b.lastVisit?.createdAt || "").localeCompare(String(a.lastVisit?.createdAt || "")));
  return Response.json({ customers });
}
