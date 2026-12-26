"use client";
import * as React from "react";
import Link from "next/link";
import {
  LayoutDashboard, CalendarDays, CalendarCheck2, CheckCircle2, Wallet, TrendingUp,
  Users, Clock, Plus, ArrowRight, CalendarOff, UserX,
} from "lucide-react";
import { Card, Button, Spinner, Avatar } from "@/components/ui";
import { AdminGuard, MonthCalendar, BookingRow, BookingEditor } from "@/components/admin";
import { fmtBaht } from "@/lib/utils";
import { todayBangkok, formatThaiDate, addDays } from "@/lib/time";
import { toast } from "sonner";

export default function AdminDashboardPage() {
  return (
    <AdminGuard>
      <DashboardInner />
    </AdminGuard>
  );
}

function DashboardInner() {
  const [date, setDate] = React.useState(todayBangkok());
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<any>(null);
  const [creating, setCreating] = React.useState(false);
  const [showHours, setShowHours] = React.useState<Record<string, boolean>>({});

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

  if (loading && !data) return <Spinner />;

  const stats = data?.stats || {};
  const today = todayBangkok();
  const capacityPct = stats.maxPerDay ? Math.min(100, Math.round(((data?.byDate?.[today] || 0) / stats.maxPerDay) * 100)) : 0;

  const statCards = [
    { icon: CalendarDays, label: "คิววันนี้ทั้งหมด", value: stats.totalToday ?? 0, sub: `รองรับสูงสุด ${stats.maxPerDay ?? "-"} คิว/วัน`, tone: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
    { icon: CalendarCheck2, label: "คิววันนี้ที่กำลังจะถึง", value: stats.upcomingToday ?? 0, sub: "ยังไม่ได้เริ่มบริการ", tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
    { icon: CheckCircle2, label: "เสร็จสิ้นวันนี้", value: stats.completedToday ?? 0, sub: `วันนี้ทำรายได้ ${fmtBaht(stats.revenueToday || 0)}`, tone: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300" },
    { icon: Wallet, label: "รายได้เดือนนี้", value: fmtBaht(stats.revenueMonth || 0), sub: `${stats.totalMonth ?? 0} คิวในเดือนนี้`, tone: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" },
    { icon: Clock, label: "ช่วงเวลาว่างวันนี้", value: `${stats.freeSlotsToday ?? 0}/${stats.totalSlotsToday ?? 0}`, sub: "ช่องเวลา (รวมทุกช่าง)", tone: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300" },
    { icon: Users, label: "ลูกค้าใหม่เดือนนี้", value: stats.newCustomersMonth ?? 0, sub: `ลูกค้าทั้งหมด ${stats.customersTotal ?? 0} ท่าน`, tone: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" },
  ];

  const holidaysMap: Record<string, string> = {};
  // วันหยุดของเดือนที่เลือกมาจาก byDate ไม่ครบ — ใช้ข้อมูลจาก selected เท่านั้นพอสำหรับเครื่องหมายวันนี้
  if (data?.isHoliday) holidaysMap[data.date] = data.isHoliday;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-white">
            <LayoutDashboard className="h-7 w-7 text-amber-700 dark:text-amber-400" /> ภาพรวมร้าน
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">สรุปคิว รายได้ และปฏิทินของร้าน • อัปเดตล่าสุดแบบเรียลไทม์จากฐานข้อมูล</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setDate(today)}>วันนี้</Button>
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> เพิ่มคิว</Button>
        </div>
      </div>

      {/* สถิติ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((s) => (
          <Card key={s.label} className="p-4">
            <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${s.tone}`}>
              <s.icon className="h-5 w-5" />
            </span>
            <p className="mt-2 text-xl font-extrabold text-stone-900 dark:text-white sm:text-2xl">{s.value}</p>
            <p className="text-xs font-bold text-stone-600 dark:text-stone-300">{s.label}</p>
            <p className="mt-0.5 text-[11px] text-stone-400">{s.sub}</p>
          </Card>
        ))}
      </div>

      {/* ความจุวันนี้ */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-stone-800 dark:text-stone-100">
            ความจุกวันนี้ ({data?.byDate?.[today] || 0} / {stats.maxPerDay ?? "-"} คิว)
          </p>
          <span className="text-xs font-semibold text-stone-400">{capacityPct}% ของโควตารายวัน</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
          <div
            className={`h-full rounded-full transition-all ${capacityPct >= 100 ? "bg-rose-500" : capacityPct >= 75 ? "bg-amber-500" : "bg-emerald-500"}`}
            style={{ width: `${capacityPct}%` }}
          />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* ปฏิทินเดือน */}
        <div className="lg:col-span-2">
          <MonthCalendar
            cursor={date}
            counts={data?.byDate || {}}
            holidays={holidaysMap}
            closedWeekdays={data?.settings?.closedWeekdays || []}
            selected={date}
            onSelect={setDate}
            onMonthChange={(d) => setDate(d)}
          />
          <p className="mt-2 px-1 text-xs text-stone-400">แตะวันที่เพื่อดูคิวรายวัน • ตัวเลขคือจำนวนคิว (ไม่รวมที่ยกเลิก)</p>
        </div>

        {/* คิวรายวัน */}
        <div className="space-y-3 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-stone-900 dark:text-white">
              คิววันที่ {formatThaiDate(date)}
              <span className="ml-2 text-sm font-semibold text-stone-400">({data?.selectedBookings?.length || 0} คิว)</span>
            </h2>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, -1))}>‹ เมื่อวาน/ก่อนหน้า</Button>
              <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, 1))}>ถัดไป ›</Button>
            </div>
          </div>

          {data?.isHoliday && (
            <Card className="flex items-center gap-3 border-rose-200 bg-rose-50 p-3.5 dark:border-rose-900/50 dark:bg-rose-900/10">
              <CalendarOff className="h-5 w-5 shrink-0 text-rose-600" />
              <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">ร้านหยุดพิเศษ: {data.isHoliday}</p>
            </Card>
          )}
          {data?.daysOff?.length > 0 && (
            <Card className="flex items-start gap-3 border-amber-200 bg-amber-50 p-3.5 dark:border-amber-900/50 dark:bg-amber-900/10">
              <UserX className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
              <div className="text-sm">
                <p className="font-bold text-amber-900 dark:text-amber-200">ช่างหยุดวันนี้:</p>
                {data.daysOff.map((o: any) => (
                  <p key={o.id} className="text-amber-800 dark:text-amber-300">• {o.barberName}{o.reason ? ` (${o.reason})` : ""}</p>
                ))}
              </div>
            </Card>
          )}

          {loading ? (
            <Spinner />
          ) : !data?.selectedBookings?.length ? (
            <Card className="p-8 text-center">
              <CalendarDays className="mx-auto h-9 w-9 text-stone-300" />
              <p className="mt-2 font-bold text-stone-700 dark:text-stone-200">วันนี้ยังไม่มีคิว</p>
              <p className="text-sm text-stone-400">ลูกค้าจะจองผ่านหน้าเว็บ หรือกด "เพิ่มคิว" เพื่อจองแทนลูกค้าที่โทรมาทางร้าน</p>
              <Button className="mt-3" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> เพิ่มคิววันนี้</Button>
            </Card>
          ) : (
            <div className="space-y-2">
              {data.selectedBookings.map((b: any) => (
                <BookingRow key={b.id} b={b} onClick={() => setEditing(b)} />
              ))}
              <p className="text-xs text-stone-400">แตะที่คิวเพื่อแก้ไขสถานะ เวลา ช่าง หรือยกเลิกคิว</p>
            </div>
          )}

          {/* คิวถัดไป */}
          {data?.upcoming?.length > 0 && (
            <Card className="p-4">
              <h3 className="flex items-center gap-1.5 font-extrabold text-stone-900 dark:text-white">
                <TrendingUp className="h-5 w-5 text-amber-700 dark:text-amber-400" /> คิวถัดไปที่กำลังจะถึง
              </h3>
              <div className="mt-2 space-y-1.5">
                {data.upcoming.slice(0, 5).map((b: any) => (
                  <button key={b.id} onClick={() => setEditing(b)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-stone-50 cursor-pointer dark:hover:bg-stone-800">
                    <span className="font-extrabold text-amber-700 dark:text-amber-400">{b.startTime}</span>
                    <span className="flex-1 truncate font-semibold text-stone-700 dark:text-stone-200">
                      {b.customerName} • {b.serviceName} กับ {b.barberName}
                    </span>
                    <span className="text-xs text-stone-400">{formatThaiDate(b.bookingDate, false)}</span>
                  </button>
                ))}
              </div>
              <Link href="/admin/bookings" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-amber-700 hover:underline dark:text-amber-400">
                ไปหน้าจัดการคิวและปฏิทิน <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          )}
        </div>
      </div>

      {/* สถิติรายช่างเดือนนี้ */}
      {data?.barberStats?.length > 0 && (
        <Card className="p-4 sm:p-5">
          <h3 className="font-extrabold text-stone-900 dark:text-white">ผลงานรายช่างประจำเดือน</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.barberStats.map((b: any) => (
              <div key={b.id} className="rounded-2xl bg-stone-50 p-4 dark:bg-stone-800/60">
                <div className="flex items-center gap-2.5">
                  <Avatar name={b.nickname || b.name} color={b.color} size={40} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-stone-900 dark:text-white">{b.name}</p>
                    <p className="truncate text-[11px] text-stone-400">{b.isActive ? "เปิดรับคิวอยู่" : "ปิดรับคิว"}</p>
                  </div>
                </div>
                <div className="mt-3 flex justify-between text-center">
                  <div><p className="font-extrabold text-stone-900 dark:text-white">{b.bookings}</p><p className="text-[10px] text-stone-400">คิวเดือนนี้</p></div>
                  <div><p className="font-extrabold text-stone-900 dark:text-white">{b.completed}</p><p className="text-[10px] text-stone-400">เสร็จสิ้น</p></div>
                  <div><p className="font-extrabold text-amber-700 dark:text-amber-400">{fmtBaht(b.revenue)}</p><p className="text-[10px] text-stone-400">รายได้</p></div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {editing && <BookingEditor booking={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {creating && <BookingEditor booking={null} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); load(); }} />}
    </div>
  );
}
