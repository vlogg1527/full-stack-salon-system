"use client";
import * as React from "react";
import {
  ClipboardList, Plus, Search, CalendarDays, Wallet, ListFilter, Download,
} from "lucide-react";
import { Card, Button, Input, Spinner, Badge } from "@/components/ui";
import { AdminGuard, MonthCalendar, BookingRow, BookingEditor } from "@/components/admin";
import { fmtBaht, BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE } from "@/lib/utils";
import { todayBangkok, formatThaiDate, addDays } from "@/lib/time";
import { toast } from "sonner";

export default function AdminBookingsPage() {
  return (
    <AdminGuard>
      <BookingsInner />
    </AdminGuard>
  );
}

function BookingsInner() {
  const [date, setDate] = React.useState(todayBangkok());
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<any>(null);
  const [creating, setCreating] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [searchResults, setSearchResults] = React.useState<any[] | null>(null);
  const [searching, setSearching] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?date=${date}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "โหลดข้อมูลไม่สำเร็จ");
      setData(d);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  React.useEffect(() => { load(); }, [load]);

  const doSearch = async () => {
    if (!q.trim()) { setSearchResults(null); return; }
    setSearching(true);
    try {
      const status = statusFilter === "all" ? "" : `&status=${statusFilter}`;
      const res = await fetch(`/api/bookings?q=${encodeURIComponent(q.trim())}${status}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "ค้นหาไม่สำเร็จ");
      setSearchResults(d.bookings || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSearching(false);
    }
  };

  const dayBookings = (data?.selectedBookings || []).filter(
    (b: any) => statusFilter === "all" || b.status === statusFilter
  );
  const dayRevenue = dayBookings.filter((b: any) => b.status === "completed").reduce((s: number, b: any) => s + b.priceSnapshot, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-white">
            <ClipboardList className="h-7 w-7 text-amber-700 dark:text-amber-400" /> จัดการคิว & ปฏิทิน
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">ปฏิทินรายเดือนและรายวัน • แก้ไข ยกเลิก หรือเพิ่มคิวแทนลูกค้าได้ที่นี่</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/bookings/export?date=${date}`}>
            <Button variant="outline"><Download className="h-4 w-4" /> ส่งออก CSV (วันที่เลือก)</Button>
          </a>
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> เพิ่มคิวใหม่</Button>
        </div>
      </div>

      {/* ค้นหาลูกค้า/รหัสคิว */}
      <Card className="p-4">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-800 dark:text-stone-100">
          <Search className="h-4 w-4 text-amber-700" /> ค้นหาคิวจากชื่อลูกค้า เบอร์โทร หรือรหัสคิว
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="เช่น ชื่อลูกค้า 0812... หรือ MN1234" onKeyDown={(e) => e.key === "Enter" && doSearch()} className="flex-1" />
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="confirmed">ยืนยันแล้ว</option>
              <option value="completed">ใช้บริการแล้ว</option>
              <option value="cancelled">ยกเลิกแล้ว</option>
              <option value="no_show">ลูกค้าไม่มา</option>
            </select>
            <Button onClick={doSearch} loading={searching}><Search className="h-4 w-4" /> ค้นหา</Button>
            {searchResults !== null && (
              <Button variant="outline" onClick={() => { setQ(""); setSearchResults(null); setStatusFilter("all"); }}>ล้างค่า</Button>
            )}
          </div>
        </div>
      </Card>

      {searchResults !== null ? (
        <div className="space-y-2">
          <p className="text-sm font-bold text-stone-600 dark:text-stone-300">
            ผลการค้นหา: {searchResults.length} รายการ {q && <>สำหรับ "{q}"</>}
          </p>
          {searchResults.length === 0 ? (
            <Card className="p-8 text-center text-sm text-stone-400">ไม่พบคิวที่ตรงกับคำค้นหา</Card>
          ) : (
            searchResults.map((b: any) => (
              <div key={b.id}>
                <BookingRow b={b} onClick={() => setEditing(b)} />
                <p className="-mt-1 px-3 pb-1 text-[11px] text-stone-400">{formatThaiDate(b.bookingDate)} • แตะเพื่อแก้ไข</p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <MonthCalendar
              cursor={date}
              counts={data?.byDate || {}}
              holidays={data?.isHoliday ? { [date]: data.isHoliday } : {}}
              closedWeekdays={data?.settings?.closedWeekdays || []}
              selected={date}
              onSelect={setDate}
              onMonthChange={(d) => setDate(d)}
            />
            <Card className="mt-3 p-4">
              <p className="flex items-center gap-1.5 text-sm font-bold text-stone-800 dark:text-stone-100">
                <ListFilter className="h-4 w-4 text-amber-700" /> กรองสถานะของวันที่เลือก
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { v: "all", l: "ทุกสถานะ" },
                  { v: "confirmed", l: "ยืนยันแล้ว" },
                  { v: "completed", l: "ใช้บริการแล้ว" },
                  { v: "cancelled", l: "ยกเลิกแล้ว" },
                  { v: "no_show", l: "ลูกค้าไม่มา" },
                ].map((o) => (
                  <button
                    key={o.v}
                    onClick={() => setStatusFilter(o.v)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer ${statusFilter === o.v ? "bg-amber-700 text-white dark:bg-amber-600" : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"}`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
            </Card>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-extrabold text-stone-900 dark:text-white">
                <CalendarDays className="mr-1.5 inline h-5 w-5 text-amber-700 dark:text-amber-400" />
                {formatThaiDate(date)}
              </h2>
              <div className="flex items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, -1))}>‹ วันก่อนหน้า</Button>
                <Button variant="ghost" size="sm" onClick={() => setDate(todayBangkok())}>วันนี้</Button>
                <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, 1))}>วันถัดไป ›</Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge className="bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200">
                ทั้งหมด {data?.selectedBookings?.length || 0} คิว
              </Badge>
              <Badge className={BOOKING_STATUS_TONE.confirmed}>ยืนยันแล้ว {(data?.selectedBookings || []).filter((b: any) => b.status === "confirmed").length}</Badge>
              <Badge className={BOOKING_STATUS_TONE.completed}>เสร็จสิ้น {(data?.selectedBookings || []).filter((b: any) => b.status === "completed").length}</Badge>
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                <Wallet className="h-3.5 w-3.5" /> รายได้วันนี้ {fmtBaht(dayRevenue)}
              </Badge>
              {data?.isHoliday && <Badge className="bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">หยุดร้าน: {data.isHoliday}</Badge>}
            </div>

            {data?.daysOff?.length > 0 && (
              <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-800 dark:bg-amber-900/15 dark:text-amber-300">
                ช่างหยุดวันนี้: {data.daysOff.map((o: any) => `${o.barberName}${o.reason ? ` (${o.reason})` : ""}`).join(", ")}
              </p>
            )}

            {loading ? (
              <Spinner />
            ) : dayBookings.length === 0 ? (
              <Card className="p-8 text-center">
                <CalendarDays className="mx-auto h-9 w-9 text-stone-300" />
                <p className="mt-2 font-bold text-stone-700 dark:text-stone-200">ไม่มีคิวในเงื่อนไขนี้</p>
                <p className="text-sm text-stone-400">เปลี่ยนวัน/สถานะ หรือเพิ่มคิวใหม่สำหรับลูกค้าที่ walk-in</p>
                <Button className="mt-3" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> เพิ่มคิววันนี้</Button>
              </Card>
            ) : (
              <div className="space-y-2">
                {dayBookings.map((b: any) => (
                  <BookingRow key={b.id} b={b} onClick={() => setEditing(b)} />
                ))}
                <p className="text-xs text-stone-400">แถบสีซ้ายมือคือสีประจำช่าง • แตะคิวเพื่อแก้ไขสถานะ/เวลา/ช่าง หรือยกเลิกคิว</p>
              </div>
            )}
          </div>
        </div>
      )}

      {editing && <BookingEditor booking={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setSearchResults(null); load(); }} />}
      {creating && <BookingEditor booking={null} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); load(); }} />}
    </div>
  );
}
