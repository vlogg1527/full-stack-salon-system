import { db } from "@/db";
import { bookings, services, barbers } from "@/db/schema";
import { asc } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { monthKey, todayBangkok } from "@/lib/time";

export const dynamic = "force-dynamic";

const STATUS_TH: Record<string, string> = {
  confirmed: "ยืนยันแล้ว",
  completed: "ใช้บริการแล้ว",
  cancelled: "ยกเลิกแล้ว",
  no_show: "ลูกค้าไม่มา",
};

function csvCell(v: any) {
  const s = String(v ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

/** GET /api/bookings/export?month=YYYY-MM หรือ ?date=YYYY-MM-DD — ส่งออก CSV สำหรับเปิดใน Excel/Google Sheets */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (e) {
    return authErrorResponse(e);
  }
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  const month = url.searchParams.get("month") || monthKey(date || todayBangkok());

  const all = await db.select().from(bookings).orderBy(asc(bookings.bookingDate), asc(bookings.startTime));
  const rows = all.filter((b) => (date ? b.bookingDate === date : b.bookingDate.startsWith(month)));
  const svcs = await db.select().from(services);
  const brbs = await db.select().from(barbers);
  const svcName = (id: string) => svcs.find((s) => s.id === id)?.name || "-";
  const brbName = (id: string) => brbs.find((b) => b.id === id)?.name || "-";

  const header = [
    "รหัสคิว", "วันที่", "เวลาเริ่ม", "เวลาสิ้นสุด", "ชื่อลูกค้า", "เบอร์โทร",
    "บริการ", "ช่าง", "ระยะเวลา (นาที)", "ราคา (บาท)", "สถานะ", "หมายเหตุ", "วันที่จอง",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const b of rows) {
    lines.push(
      [
        b.code, b.bookingDate, b.startTime, b.endTime, b.customerName, b.customerPhone,
        svcName(b.serviceId), brbName(b.barberId), b.durationSnapshot, b.priceSnapshot,
        STATUS_TH[b.status] || b.status, b.notes || "", new Date(b.createdAt).toISOString().slice(0, 10),
      ]
        .map(csvCell)
        .join(",")
    );
  }
  // BOM ช่วยให้ Excel เปิดไฟล์ UTF-8 ภาษาไทยได้ถูกต้อง
  const csv = "\uFEFF" + lines.join("\r\n");
  const filename = `bookings-${date || month}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
