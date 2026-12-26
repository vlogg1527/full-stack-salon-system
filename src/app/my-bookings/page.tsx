"use client";
import * as React from "react";
import Link from "next/link";
import {
  CalendarDays, Clock, Scissors, UserRound, CalendarPlus, History, CalendarClock,
  XCircle, LogIn, RefreshCw, Ticket,
} from "lucide-react";
import { Card, Button, Badge, Modal, Spinner, EmptyState, apiFetch, Input } from "@/components/ui";
import { toast } from "sonner";
import { useAuth } from "@/components/providers";
import { cn, fmtBaht, BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE } from "@/lib/utils";
import { todayBangkok, addDays, formatThaiDate, weekdayOf, WEEKDAYS_SHORT_TH, isPastSlot } from "@/lib/time";

export default function MyBookingsPage() {
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState<"upcoming" | "history">("upcoming");
  const [rescheduleTarget, setRescheduleTarget] = React.useState<any>(null);
  const [cancelTarget, setCancelTarget] = React.useState<any>(null);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const d = await apiFetch("/api/bookings");
      setBookings(d.bookings || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => { load(); }, [load]);

  if (authLoading || loading) return <Spinner />;
  if (!user) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-7 w-7" />}
        title="เข้าสู่ระบบเพื่อดูคิวของคุณ"
        desc="คิวทั้งหมดของคุณจะแสดงที่นี่ ทั้งคิวที่กำลังจะถึงและประวัติการใช้บริการ"
        action={<Link href="/login?next=/my-bookings"><Button><LogIn className="h-4 w-4" /> เข้าสู่ระบบ</Button></Link>}
      />
    );
  }

  const today = todayBangkok();
  const upcoming = bookings.filter(
    (b) => b.status === "confirmed" && !isPastSlot(b.bookingDate, b.startTime)
  );
  const upcomingSorted = [...upcoming].sort((a, b) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`));
  const history = bookings.filter((b) => !upcoming.includes(b));

  const doCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/bookings/${cancelTarget.id}`, { method: "POST", body: JSON.stringify({ action: "cancel" }) });
      toast.success("ยกเลิกคิวเรียบร้อยแล้ว");
      setCancelTarget(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const list = tab === "upcoming" ? upcomingSorted : history;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 dark:text-white">คิวของฉัน</h1>
          <p className="text-sm text-stone-500">ตรวจสอบสถานะ เลื่อนหรือยกเลิกคิวได้ที่นี่</p>
        </div>
        <Link href="/book"><Button><CalendarPlus className="h-4 w-4" /> จองคิวเพิ่ม</Button></Link>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
        <button
          onClick={() => setTab("upcoming")}
          className={cn("flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold cursor-pointer", tab === "upcoming" ? "bg-white shadow-sm text-amber-800 dark:bg-stone-900 dark:text-amber-300" : "text-stone-500")}
        >
          <CalendarClock className="h-4 w-4" /> คิวที่กำลังจะถึง ({upcomingSorted.length})
        </button>
        <button
          onClick={() => setTab("history")}
          className={cn("flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold cursor-pointer", tab === "history" ? "bg-white shadow-sm text-amber-800 dark:bg-stone-900 dark:text-amber-300" : "text-stone-500")}
        >
          <History className="h-4 w-4" /> ประวัติทั้งหมด ({history.length})
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={tab === "upcoming" ? <CalendarDays className="h-7 w-7" /> : <History className="h-7 w-7" />}
          title={tab === "upcoming" ? "ยังไม่มีคิวที่กำลังจะถึง" : "ยังไม่มีประวัติการจอง"}
          desc={tab === "upcoming" ? "จองบริการครั้งแรกเลย เลือกเวลาได้จากคิวว่างแบบเรียลไทม์" : "เมื่อใช้บริการหรือยกเลิกคิวแล้ว ประวัติจะแสดงที่นี่"}
          action={tab === "upcoming" ? <Link href="/book"><Button><CalendarPlus className="h-4 w-4" /> จองคิวเลย</Button></Link> : undefined}
        />
      ) : (
        <div className="space-y-3">
          {list.map((b) => (
            <BookingCard
              key={b.id}
              b={b}
              canManage={tab === "upcoming" && b.status === "confirmed"}
              onReschedule={() => setRescheduleTarget(b)}
              onCancel={() => setCancelTarget(b)}
            />
          ))}
        </div>
      )}

      {rescheduleTarget && (
        <RescheduleModal
          booking={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onDone={() => { setRescheduleTarget(null); load(); }}
        />
      )}

      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="ยืนยันการยกเลิกคิว">
        {cancelTarget && (
          <div>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              ต้องการยกเลิกคิว <b>{cancelTarget.code}</b> ({cancelTarget.serviceName}) วันที่ {formatThaiDate(cancelTarget.bookingDate)} เวลา {cancelTarget.startTime} น.?
            </p>
            <p className="mt-2 text-sm text-stone-400">ช่วงเวลานี้จะถูกปล่อยว่างให้ลูกค้าท่านอื่นจองต่อทันที การยกเลิกไม่สามารถย้อนกลับได้ (หากต้องการใช้บริการ กรุณาจองใหม่)</p>
            <div className="mt-5 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setCancelTarget(null)}>เก็บคิวไว้</Button>
              <Button variant="danger" className="flex-1" loading={busy} onClick={doCancel}>
                <XCircle className="h-4 w-4" /> ยกเลิกคิวนี้
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function BookingCard({ b, canManage, onReschedule, onCancel }: any) {
  const isPast = isPastSlot(b.bookingDate, b.startTime);
  return (
    <Card className={cn("p-4 sm:p-5", b.status === "cancelled" && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-extrabold tracking-wide text-white dark:bg-stone-100 dark:text-stone-900">
          <Ticket className="h-3.5 w-3.5" /> {b.code}
        </span>
        <Badge className={BOOKING_STATUS_TONE[b.status] || "bg-stone-100 text-stone-700"}>
          {BOOKING_STATUS_LABEL[b.status] || b.status}
        </Badge>
        {b.status === "confirmed" && !isPast && b.queueNo && (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            คิวที่ {b.queueNo} ของวันนั้น
          </span>
        )}
      </div>
      <div className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
        <p className="flex items-center gap-2 font-bold text-stone-900 dark:text-white">
          <Scissors className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" /> {b.serviceName}
          <span className="font-semibold text-stone-400">({b.durationSnapshot} นาที)</span>
        </p>
        <p className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
          <UserRound className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" /> ช่าง: {b.barberName}
        </p>
        <p className="flex items-center gap-2 text-stone-600 dark:text-stone-300 sm:col-span-2">
          <Clock className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          {formatThaiDate(b.bookingDate)} • {b.startTime}–{b.endTime} น.
        </p>
      </div>
      {b.notes && <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500 dark:bg-stone-800">หมายเหตุ: {b.notes}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-stone-200 pt-3 dark:border-stone-700">
        <p className="text-sm text-stone-500">ค่าบริการโดยประมาณ <b className="text-base text-amber-700 dark:text-amber-400">{fmtBaht(b.priceSnapshot)}</b></p>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="soft" size="sm" onClick={onReschedule}>
              <RefreshCw className="h-3.5 w-3.5" /> เลื่อนคิว
            </Button>
            <Button variant="outline" size="sm" onClick={onCancel} className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-stone-800">
              <XCircle className="h-3.5 w-3.5" /> ยกเลิกคิว
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

function RescheduleModal({ booking, onClose, onDone }: { booking: any; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = React.useState(booking.bookingDate);
  const [time, setTime] = React.useState("");
  const [slots, setSlots] = React.useState<any[]>([]);
  const [closedReason, setClosedReason] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [settings, setSettings] = React.useState<any>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then((d) => setSettings(d.settings)).catch(() => {});
  }, []);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/availability?date=${date}&serviceId=${booking.serviceId}&barberId=${booking.barberId}`)
      .then((r) => r.json())
      .then((d) => {
        setSlots((d.slots || []).filter((s: any) => !(s.time === booking.startTime && date === booking.bookingDate)));
        setClosedReason(d.closedReason || null);
      })
      .catch(() => toast.error("โหลดเวลาว่างไม่สำเร็จ"))
      .finally(() => setLoading(false));
  }, [date, booking]);

  const advanceDays = settings?.advanceDays || 30;
  const today = todayBangkok();
  const dayOptions = Array.from({ length: Math.min(14, advanceDays) }, (_, i) => {
    const d = addDays(today, i);
    return { date: d, closed: settings?.closedWeekdays?.includes(weekdayOf(d)), label: i === 0 ? "วันนี้" : i === 1 ? "พรุ่งนี้" : WEEKDAYS_SHORT_TH[weekdayOf(d)] };
  });

  const submit = async () => {
    if (!time) return toast.error("กรุณาเลือกเวลาใหม่");
    setBusy(true);
    try {
      await apiFetch(`/api/bookings/${booking.id}`, { method: "POST", body: JSON.stringify({ action: "reschedule", date, time }) });
      toast.success("เลื่อนคิวเรียบร้อยแล้ว");
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`เลื่อนคิว ${booking.code}`} wide>
      <p className="text-sm text-stone-500">
        คิวเดิม: {formatThaiDate(booking.bookingDate)} เวลา {booking.startTime} น. • {booking.serviceName} กับ {booking.barberName}
      </p>
      <p className="mb-2 mt-4 text-sm font-bold">เลือกวันใหม่</p>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {dayOptions.map((d) => (
          <button
            key={d.date}
            disabled={d.closed}
            onClick={() => { setDate(d.date); setTime(""); }}
            className={cn(
              "flex w-[62px] shrink-0 flex-col items-center rounded-2xl border-2 px-1 py-2",
              d.closed
                ? "cursor-not-allowed border-stone-100 bg-stone-50 text-stone-300 dark:border-stone-800 dark:bg-stone-900"
                : date === d.date
                  ? "border-amber-600 bg-amber-700 text-white dark:bg-amber-600 cursor-pointer"
                  : "border-stone-200 bg-white cursor-pointer dark:border-stone-700 dark:bg-stone-900"
            )}
          >
            <span className="text-[10px] font-bold">{d.closed ? "หยุด" : d.label}</span>
            <span className="text-base font-extrabold">{new Date(`${d.date}T00:00:00Z`).getUTCDate()}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Input type="date" value={date} min={today} max={addDays(today, advanceDays)} onChange={(e) => { setDate(e.target.value); setTime(""); }} className="h-10 w-[170px]" />
        <span className="text-sm font-semibold text-stone-500">{formatThaiDate(date)}</span>
      </div>

      <p className="mb-2 mt-4 text-sm font-bold">เลือกเวลาใหม่</p>
      {loading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-stone-500"><Spinner /> กำลังเช็กคิวว่าง...</div>
      ) : closedReason ? (
        <p className="rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-600 dark:bg-stone-800">{closedReason}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {slots.map((s) => (
            <button
              key={s.time}
              disabled={!s.available}
              onClick={() => setTime(s.time)}
              className={cn(
                "rounded-xl border px-2 py-2",
                !s.available
                  ? "cursor-not-allowed border-stone-100 bg-stone-50 text-stone-300 line-through dark:border-stone-800 dark:bg-stone-900"
                  : time === s.time
                    ? "border-amber-600 bg-amber-700 font-bold text-white dark:bg-amber-600 cursor-pointer"
                    : "border-stone-200 bg-white hover:border-amber-400 cursor-pointer dark:border-stone-700 dark:bg-stone-900"
              )}
            >
              <span className="block text-sm font-bold">{s.time}</span>
              <span className="block text-[10px] opacity-75">{s.available ? `ถึง ${s.endTime}` : s.reason || "เต็ม"}</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-5 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onClose}>ยกเลิก</Button>
        <Button className="flex-1" loading={busy} disabled={!time} onClick={submit}>
          <CalendarClock className="h-4 w-4" /> ยืนยันเลื่อนคิว {time && `(${time} น.)`}
        </Button>
      </div>
    </Modal>
  );
}
