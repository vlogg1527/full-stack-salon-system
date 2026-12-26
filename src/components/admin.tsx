"use client";
import * as React from "react";
import Link from "next/link";
import { ShieldAlert, Clock, Ticket } from "lucide-react";
import { Card, Button, Badge, Modal, Spinner, EmptyState, Input, Textarea, Label, Select, Field, Avatar } from "./ui";
import { useAuth } from "./providers";
import { cn, fmtBaht, BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE } from "@/lib/utils";
import { formatThaiDate, weekdayOf, addDays, todayBangkok } from "@/lib/time";
import { toast } from "sonner";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-7 w-7" />}
        title="ต้องเข้าสู่ระบบในฐานะเจ้าของร้าน"
        desc="หน้านี้สำหรับแอดมินเท่านั้น กรุณาเข้าสู่ระบบด้วยบัญชีแอดมินของร้าน"
        action={<Link href="/login?next=/admin"><Button>เข้าสู่ระบบแอดมิน</Button></Link>}
      />
    );
  }
  if (user.role !== "admin") {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-7 w-7" />}
        title="บัญชีนี้ไม่มีสิทธิ์แอดมิน"
        desc={`บัญชี ${user.email} เป็นบัญชีลูกค้า หากคุณเป็นเจ้าของร้านกรุณาเข้าสู่ระบบด้วยอีเมลแอดมิน (admin@mane.studio)`}
        action={<Link href="/"><Button variant="outline">กลับหน้าแรก</Button></Link>}
      />
    );
  }
  return <>{children}</>;
}

export function MonthCalendar({
  cursor, // YYYY-MM-DD ใดวันหนึ่งของเดือนที่แสดง
  counts,
  selected,
  holidays = {},
  closedWeekdays = [],
  onSelect,
  onMonthChange,
}: {
  cursor: string;
  counts: Record<string, number>;
  selected: string;
  holidays?: Record<string, string>;
  closedWeekdays?: number[];
  onSelect: (d: string) => void;
  onMonthChange: (d: string) => void;
}) {
  const year = Number(cursor.slice(0, 4));
  const month = Number(cursor.slice(5, 7));
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const startWeekday = weekdayOf(first);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: startWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`),
  ];
  const prevMonth = addDays(first, -1).slice(0, 8) + "15";
  const nextMonth = addDays(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`, 1).slice(0, 8) + "15";
  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("th-TH", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => onMonthChange(prevMonth)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-bold hover:bg-stone-50 cursor-pointer dark:border-stone-700 dark:hover:bg-stone-800">‹ เดือนก่อน</button>
        <p className="font-extrabold text-stone-900 dark:text-white">{monthLabel}</p>
        <button onClick={() => onMonthChange(nextMonth)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-bold hover:bg-stone-50 cursor-pointer dark:border-stone-700 dark:hover:bg-stone-800">เดือนถัดไป ›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-stone-400">
        {["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."].map((d, i) => (
          <div key={i} className={i === 0 ? "text-rose-500" : ""}>{d}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`x${i}`} />;
          const count = counts[d] || 0;
          const isHoliday = !!holidays[d];
          const isClosedWeekday = closedWeekdays.includes(weekdayOf(d));
          const isSelected = d === selected;
          return (
            <button
              key={d}
              onClick={() => onSelect(d)}
              className={cn(
                "relative flex min-h-[52px] flex-col items-center rounded-xl border px-1 py-1.5 transition-all cursor-pointer sm:min-h-[60px]",
                isSelected
                  ? "border-amber-600 bg-amber-700 text-white shadow-sm dark:bg-amber-600"
                  : "border-stone-100 bg-white hover:border-amber-300 dark:border-stone-800 dark:bg-stone-900"
              )}
            >
              <span className={cn("text-sm font-extrabold", !isSelected && weekdayOf(d) === 0 && "text-rose-500")}>{Number(d.slice(8, 10))}</span>
              {isHoliday ? (
                <span className={cn("mt-0.5 text-[9px] font-bold leading-tight", isSelected ? "text-white/90" : "text-rose-500")}>หยุดร้าน</span>
              ) : isClosedWeekday ? (
                <span className={cn("mt-0.5 text-[9px] font-bold", isSelected ? "text-white/80" : "text-stone-400")}>หยุดประจำ</span>
              ) : count > 0 ? (
                <span className={cn("mt-0.5 rounded-full px-1.5 py-px text-[10px] font-extrabold", isSelected ? "bg-white text-amber-800" : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300")}>
                  {count} คิว
                </span>
              ) : (
                <span className={cn("mt-0.5 text-[9px]", isSelected ? "text-white/70" : "text-stone-300 dark:text-stone-600")}>ว่าง</span>
              )}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

export function BookingRow({ b, onClick, showStatus = true }: { b: any; onClick?: () => void; showStatus?: boolean }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3.5 py-3 text-left transition-all hover:border-amber-300 hover:shadow-sm cursor-pointer dark:border-stone-800 dark:bg-stone-900 dark:hover:border-amber-800">
      <div className="w-[52px] shrink-0 text-center">
        <p className="text-sm font-extrabold text-stone-900 dark:text-white">{b.startTime}</p>
        <p className="text-[10px] text-stone-400">ถึง {b.endTime}</p>
      </div>
      <div className="h-10 w-1 shrink-0 rounded-full" style={{ backgroundColor: b.barberColor || "#b45309" }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-stone-900 dark:text-white">
          {b.customerName} <span className="font-medium text-stone-400">• {b.customerPhone}</span>
        </p>
        <p className="truncate text-xs text-stone-500">
          {b.serviceName} กับ {b.barberName} • {fmtBaht(b.priceSnapshot)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {showStatus && <Badge className={BOOKING_STATUS_TONE[b.status]}>{BOOKING_STATUS_LABEL[b.status] || b.status}</Badge>}
        <span className="text-[10px] font-bold text-stone-400">{b.code}</span>
      </div>
    </button>
  );
}

export function BookingEditor({
  booking,
  onClose,
  onSaved,
}: {
  booking: any | null; // null = สร้างคิวใหม่ (walk-in)
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !booking;
  const [services, setServices] = React.useState<any[]>([]);
  const [barbers, setBarbers] = React.useState<any[]>([]);
  const [form, setForm] = React.useState({
    customerName: booking?.customerName || "",
    customerPhone: booking?.customerPhone || "",
    serviceId: booking?.serviceId || "",
    barberId: booking?.barberId || "any",
    date: booking?.bookingDate || todayBangkok(),
    time: booking?.startTime || "",
    status: booking?.status || "confirmed",
    notes: booking?.notes || "",
  });
  const [slots, setSlots] = React.useState<any[]>([]);
  const [closedReason, setClosedReason] = React.useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/services?all=1").then((r) => r.json()),
      fetch("/api/barbers?all=1").then((r) => r.json()),
    ]).then(([s, b]) => {
      setServices((s.services || []).filter((x: any) => x.isActive || x.id === form.serviceId));
      setBarbers(b.barbers || []);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!form.serviceId || !form.date) return;
    let cancelled = false;
    setLoadingSlots(true);
    fetch(`/api/availability?date=${form.date}&serviceId=${form.serviceId}&barberId=${form.barberId}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setSlots(d.slots || []);
        setClosedReason(d.closedReason || null);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoadingSlots(false));
    return () => { cancelled = true; };
  }, [form.date, form.serviceId, form.barberId]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (!form.customerName.trim()) return toast.error("กรุณากรอกชื่อลูกค้า");
    if (!/^[0-9+\-\s]{9,15}$/.test(form.customerPhone.trim())) return toast.error("เบอร์โทรศัพท์ไม่ถูกต้อง");
    if (!form.serviceId) return toast.error("กรุณาเลือกบริการ");
    if (!form.time) return toast.error("กรุณาเลือกเวลา");
    setBusy(true);
    try {
      if (isNew) {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceId: form.serviceId, barberId: form.barberId, date: form.date, time: form.time,
            customerName: form.customerName.trim(), customerPhone: form.customerPhone.trim(), notes: form.notes,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "สร้างคิวไม่สำเร็จ");
        toast.success(`สร้างคิว ${data.booking.code} เรียบร้อย`);
      } else {
        const res = await fetch(`/api/bookings/${booking.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerName: form.customerName.trim(), customerPhone: form.customerPhone.trim(),
            serviceId: form.serviceId, barberId: form.barberId, date: form.date, time: form.time,
            status: form.status, notes: form.notes,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "บันทึกไม่สำเร็จ");
        toast.success("บันทึกการแก้ไขคิวเรียบร้อย");
      }
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!booking) return;
    if (!confirm(`ลบ/ยกเลิกคิว ${booking.code} ของ ${booking.customerName}?\n(คิวที่มีประวัติแล้วจะถูกเปลี่ยนเป็น "ยกเลิก" เพื่อรักษาประวัติ)`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ลบไม่สำเร็จ");
      toast.success(data.deleted ? "ลบคิวเรียบร้อย" : "ยกเลิกคิวเรียบร้อย");
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={isNew ? "เพิ่มคิวใหม่ (Walk-in / จองแทนลูกค้า)" : `แก้ไขคิว ${booking.code}`} wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อลูกค้า *">
            <Input value={form.customerName} onChange={set("customerName")} placeholder="ชื่อลูกค้า" />
          </Field>
          <Field label="เบอร์โทรศัพท์ *">
            <Input value={form.customerPhone} onChange={set("customerPhone")} placeholder="0812345678" inputMode="tel" />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="บริการ *">
            <Select value={form.serviceId} onChange={set("serviceId")}>
              <option value="">— เลือกบริการ —</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name} • {fmtBaht(s.price)} • {s.durationMin} นาที</option>
              ))}
            </Select>
          </Field>
          <Field label="ช่างทำผม">
            <Select value={form.barberId} onChange={set("barberId")}>
              <option value="any">ช่างที่ว่างที่สุด (อัตโนมัติ)</option>
              {barbers.filter((b) => b.isActive || b.id === booking?.barberId).map((b) => (
                <option key={b.id} value={b.id}>{b.name}{b.specialty ? ` — ${b.specialty}` : ""}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="วันที่">
          <Input type="date" value={form.date} onChange={set("date")} />
          <p className="mt-1 text-xs text-stone-400">{form.date ? formatThaiDate(form.date) : ""}</p>
        </Field>

        <div>
          <Label>เวลาเริ่มต้น *</Label>
          {loadingSlots ? (
            <div className="flex items-center gap-2 text-sm text-stone-500"><Spinner /> กำลังเช็กเวลาว่าง...</div>
          ) : closedReason ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">{closedReason}</p>
          ) : !form.serviceId ? (
            <p className="rounded-xl bg-stone-100 px-3 py-2.5 text-sm text-stone-500 dark:bg-stone-800">เลือกบริการและวันที่ก่อน เวลาว่างจะแสดงที่นี่</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((s) => (
                <button
                  key={s.time}
                  disabled={!s.available && s.time !== form.time}
                  onClick={() => setForm((f) => ({ ...f, time: s.time }))}
                  className={cn(
                    "rounded-xl border px-2 py-2 text-center text-sm font-bold",
                    form.time === s.time
                      ? "border-amber-600 bg-amber-700 text-white dark:bg-amber-600 cursor-pointer"
                      : !s.available
                        ? "cursor-not-allowed border-stone-100 bg-stone-50 text-stone-300 line-through dark:border-stone-800 dark:bg-stone-900"
                        : "border-stone-200 bg-white hover:border-amber-400 cursor-pointer dark:border-stone-700 dark:bg-stone-900"
                  )}
                >
                  {s.time}
                </button>
              ))}
            </div>
          )}
          {form.time && <p className="mt-1.5 flex items-center gap-1 text-xs text-stone-400"><Clock className="h-3.5 w-3.5" /> เวลาที่เลือก: {form.time} น.</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {!isNew && (
            <Field label="สถานะคิว">
              <Select value={form.status} onChange={set("status")}>
                <option value="confirmed">ยืนยันแล้ว</option>
                <option value="completed">ใช้บริการแล้ว (เสร็จสิ้น)</option>
                <option value="cancelled">ยกเลิกแล้ว</option>
                <option value="no_show">ลูกค้าไม่มาตามนัด</option>
              </Select>
            </Field>
          )}
          <Field label="หมายเหตุ">
            <Input value={form.notes} onChange={set("notes")} placeholder="หมายเหตุถึงช่าง (ถ้ามี)" />
          </Field>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button className="flex-1" loading={busy} onClick={save}>
            {isNew ? "สร้างคิว" : "บันทึกการแก้ไข"}
          </Button>
          {!isNew && (
            <Button variant="danger" loading={deleting} onClick={remove}>
              <Ticket className="h-4 w-4" /> {booking.status === "cancelled" ? "ลบคิวถาวร" : "ยกเลิกคิว"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function BookingMarker({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} /> {label}
    </span>
  );
}

export { Avatar };
