"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Sparkles, UserRound, CalendarDays, CheckCircle2, Clock, Wallet, Timer, ArrowLeft, ArrowRight,
  Check, Phone, User, StickyNote, PartyPopper, Users,
} from "lucide-react";
import { Card, Button, Input, Textarea, Field, Spinner, Avatar, apiFetch } from "@/components/ui";
import { toast } from "sonner";
import { useAuth } from "@/components/providers";
import { cn, fmtBaht } from "@/lib/utils";
import { todayBangkok, addDays, formatThaiDate, weekdayOf, WEEKDAYS_SHORT_TH, diffDays } from "@/lib/time";

type Draft = { serviceId?: string; barberId?: string; date?: string; time?: string; name?: string; phone?: string; notes?: string };

function BookInner() {
  const router = useRouter();
  const search = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const [step, setStep] = React.useState(1);
  const [services, setServices] = React.useState<any[]>([]);
  const [barbers, setBarbers] = React.useState<any[]>([]);
  const [settings, setSettings] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  const [serviceId, setServiceId] = React.useState("");
  const [barberId, setBarberId] = React.useState("any");
  const [date, setDate] = React.useState(todayBangkok());
  const [time, setTime] = React.useState("");
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const [slots, setSlots] = React.useState<any[]>([]);
  const [closedReason, setClosedReason] = React.useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState<any>(null);

  const service = services.find((s) => s.id === serviceId);
  const barber = barbers.find((b) => b.id === barberId);

  // โหลดข้อมูลเริ่มต้น + คืนค่า draft หลังกลับจากหน้า login
  React.useEffect(() => {
    Promise.all([
      fetch("/api/services").then((r) => r.json()),
      fetch("/api/barbers").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ])
      .then(([s, b, st]) => {
        setServices(s.services || []);
        setBarbers(b.barbers || []);
        setSettings(st.settings);
        const qService = search.get("service");
        const qBarber = search.get("barber");
        let draft: Draft = {};
        try { draft = JSON.parse(sessionStorage.getItem("mane-draft") || "{}"); } catch {}
        const initService = qService || draft.serviceId || "";
        const initBarber = qBarber || draft.barberId || "any";
        if (initService) setServiceId(initService);
        if (draft.date) setDate(draft.date);
        if (draft.time) setTime(draft.time);
        setBarberId(initBarber);
        if (draft.notes) setNotes(draft.notes);
        if (initService && (qBarber || draft.barberId)) setStep(draft.date && draft.time ? 4 : 3);
        else if (initService) setStep(2);
      })
      .catch(() => toast.error("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้า"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (user) {
      setName((v) => v || user.name || "");
      setPhone((v) => v || user.phone || "");
    }
  }, [user]);

  const saveDraft = () => {
    try {
      sessionStorage.setItem("mane-draft", JSON.stringify({ serviceId, barberId, date, time, name, phone, notes }));
    } catch {}
  };

  // ช่างที่ทำบริการที่เลือกได้
  const eligibleBarbers = React.useMemo(() => {
    if (!serviceId) return barbers;
    const svc = services.find((s) => s.id === serviceId);
    if (!svc) return barbers;
    const filtered = barbers.filter((b) => !b.serviceIds?.length || b.serviceIds.includes(serviceId));
    return filtered.length ? filtered : barbers;
  }, [barbers, serviceId, services]);

  React.useEffect(() => {
    if (barberId !== "any" && eligibleBarbers.length && !eligibleBarbers.some((b) => b.id === barberId)) {
      setBarberId("any");
    }
  }, [eligibleBarbers, barberId]);

  // โหลดเวลาว่างเมื่ออยู่ขั้นที่ 3
  React.useEffect(() => {
    if (step !== 3 || !serviceId) return;
    let cancelled = false;
    setSlotsLoading(true);
    setClosedReason(null);
    fetch(`/api/availability?date=${date}&serviceId=${serviceId}&barberId=${barberId}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setSlots(d.slots || []);
        setClosedReason(d.closedReason || null);
        if (time && !(d.slots || []).some((s: any) => s.time === time && s.available)) setTime("");
      })
      .catch(() => !cancelled && toast.error("โหลดเวลาว่างไม่สำเร็จ"))
      .finally(() => !cancelled && setSlotsLoading(false));
    return () => { cancelled = true; };
  }, [step, date, serviceId, barberId]); // eslint-disable-line

  const advanceDays = settings?.advanceDays || 30;
  const dayOptions = React.useMemo(() => {
    const today = todayBangkok();
    return Array.from({ length: Math.min(14, advanceDays) }, (_, i) => {
      const d = addDays(today, i);
      const closed = settings?.closedWeekdays?.includes(weekdayOf(d));
      return { date: d, closed, label: i === 0 ? "วันนี้" : i === 1 ? "พรุ่งนี้" : WEEKDAYS_SHORT_TH[weekdayOf(d)] };
    });
  }, [settings, advanceDays]);

  const goNext = () => {
    if (step === 1 && !serviceId) return toast.error("กรุณาเลือกบริการก่อน");
    if (step === 3 && !time) return toast.error("กรุณาเลือกเวลาที่ว่างก่อน");
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirm = async () => {
    if (!user) {
      saveDraft();
      toast.info("กรุณาเข้าสู่ระบบก่อนยืนยันการจอง");
      router.push("/login?next=/book");
      return;
    }
    if (!name.trim()) return toast.error("กรุณากรอกชื่อผู้จอง");
    if (!/^[0-9+\-\s]{9,15}$/.test(phone.trim())) return toast.error("เบอร์โทรศัพท์ไม่ถูกต้อง");
    setSubmitting(true);
    try {
      const data = await apiFetch("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ serviceId, barberId, date, time, customerName: name.trim(), customerPhone: phone.trim(), notes }),
      });
      sessionStorage.removeItem("mane-draft");
      setDone(data.booking);
      toast.success("จองคิวสำเร็จ!");
      window.scrollTo({ top: 0 });
    } catch (e: any) {
      toast.error(e.message);
      setStep(3);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || authLoading) return <Spinner />;

  if (done) {
    return (
      <div className="mx-auto max-w-lg space-y-4 pt-4">
        <Card className="p-6 text-center sm:p-8">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30">
            <PartyPopper className="h-8 w-8" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-stone-900 dark:text-white">จองคิวเรียบร้อย!</h1>
          <p className="mt-1 text-sm text-stone-500">เก็บรหัสคิวนี้ไว้ เมื่อมาถึงร้าน หรือเปิดดูได้เสมอใน "คิวของฉัน"</p>
          <div className="mx-auto mt-5 max-w-xs rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/10">
            <p className="text-xs font-bold tracking-widest text-amber-700 dark:text-amber-400">รหัสคิว (BOOKING CODE)</p>
            <p className="text-3xl font-extrabold tracking-wide text-stone-900 dark:text-white">{done.code}</p>
          </div>
          <div className="mt-5 space-y-2 rounded-2xl bg-stone-50 p-4 text-left text-sm dark:bg-stone-800/60">
            <Row label="บริการ" value={done.serviceName} />
            <Row label="ช่าง" value={done.barberName} />
            <Row label="วันเวลา" value={`${formatThaiDate(done.bookingDate)} เวลา ${done.startTime}–${done.endTime} น.`} />
            <Row label="ผู้จอง" value={`${done.customerName} • ${done.customerPhone}`} />
            <Row label="ราคาโดยประมาณ" value={fmtBaht(done.priceSnapshot)} />
          </div>
          <p className="mt-4 flex items-start gap-1.5 text-left text-xs text-stone-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            มาถึงร้านก่อนเวลานัด 5–10 นาที หากติดธุระ สามารถเลื่อนหรือยกเลิกคิวได้จากเมนู "คิวของฉัน"
          </p>
        </Card>
        <div className="flex gap-2">
          <Link href="/my-bookings" className="flex-1"><Button className="w-full">ดูคิวของฉัน</Button></Link>
          <Link href="/" className="flex-1"><Button variant="outline" className="w-full">กลับหน้าแรก</Button></Link>
        </div>
      </div>
    );
  }

  const stepMeta = [
    { n: 1, label: "บริการ", icon: Sparkles },
    { n: 2, label: "ช่าง", icon: UserRound },
    { n: 3, label: "วันเวลา", icon: CalendarDays },
    { n: 4, label: "ยืนยัน", icon: CheckCircle2 },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold text-stone-900 dark:text-white">จองคิวทำผม</h1>
      <p className="mt-0.5 text-sm text-stone-500">
        {settings ? `เปิด ${settings.openTime}–${settings.closeTime} น. • จองล่วงหน้าได้ ${advanceDays} วัน` : "เลือกบริการ ช่าง และช่วงเวลาที่สะดวก"}
      </p>

      {/* Stepper */}
      <div className="mt-5 flex items-center">
        {stepMeta.map((s, i) => (
          <React.Fragment key={s.n}>
            <button
              onClick={() => step > s.n && setStep(s.n)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold sm:px-3.5 sm:text-sm",
                step === s.n
                  ? "bg-amber-700 text-white dark:bg-amber-600"
                  : step > s.n
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 cursor-pointer"
                    : "bg-stone-100 text-stone-400 dark:bg-stone-800"
              )}
            >
              {step > s.n ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
              <span className="hidden xs:inline sm:inline">{s.label}</span>
            </button>
            {i < 3 && <div className={cn("mx-1 h-0.5 flex-1 rounded", step > s.n ? "bg-emerald-400" : "bg-stone-200 dark:bg-stone-700")} />}
          </React.Fragment>
        ))}
      </div>

      <div className="mt-5">
        {step === 1 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {services.map((s) => (
              <button
                key={s.id}
                onClick={() => setServiceId(s.id)}
                className={cn(
                  "rounded-2xl border-2 p-4 text-left transition-all cursor-pointer",
                  serviceId === s.id
                    ? "border-amber-600 bg-amber-50 shadow-sm dark:border-amber-500 dark:bg-amber-900/15"
                    : "border-stone-200 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-stone-900 dark:text-white">{s.name}</p>
                  <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", serviceId === s.id ? "border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500" : "border-stone-300 dark:border-stone-600")}>
                    {serviceId === s.id && <Check className="h-4 w-4" />}
                  </span>
                </div>
                {s.description && <p className="mt-0.5 line-clamp-2 text-sm text-stone-500">{s.description}</p>}
                <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
                  <span className="font-extrabold text-amber-700 dark:text-amber-400">{fmtBaht(s.price)}</span>
                  <span className="inline-flex items-center gap-1 text-stone-500"><Timer className="h-4 w-4" /> {s.durationMin} นาที</span>
                  {s.category && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-500 dark:bg-stone-800">{s.category}</span>}
                </p>
              </button>
            ))}
            {services.length === 0 && <p className="text-sm text-stone-400">ยังไม่มีบริการที่เปิดให้บริการ</p>}
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => setBarberId("any")}
              className={cn(
                "rounded-2xl border-2 p-4 text-left transition-all cursor-pointer",
                barberId === "any"
                  ? "border-amber-600 bg-amber-50 dark:border-amber-500 dark:bg-amber-900/15"
                  : "border-stone-200 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900"
              )}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900">
                  <Users className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-stone-900 dark:text-white">ช่างที่ว่างที่สุด</p>
                  <p className="text-xs text-stone-500">ระบบจัดช่างที่ว่างในช่วงเวลานั้นให้อัตโนมัติ • เร็วที่สุด</p>
                </div>
                {barberId === "any" && <CheckCircle2 className="h-6 w-6 shrink-0 text-amber-600" />}
              </div>
            </button>
            {eligibleBarbers.map((b) => (
              <button
                key={b.id}
                onClick={() => setBarberId(b.id)}
                className={cn(
                  "rounded-2xl border-2 p-4 text-left transition-all cursor-pointer",
                  barberId === b.id
                    ? "border-amber-600 bg-amber-50 dark:border-amber-500 dark:bg-amber-900/15"
                    : "border-stone-200 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900"
                )}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={b.nickname || b.name} color={b.color} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-stone-900 dark:text-white">{b.name}</p>
                    {b.specialty && <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">{b.specialty}</p>}
                    {b.bio && <p className="line-clamp-1 text-xs text-stone-500">{b.bio}</p>}
                  </div>
                  {barberId === b.id && <CheckCircle2 className="h-6 w-6 shrink-0 text-amber-600" />}
                </div>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-bold text-stone-700 dark:text-stone-200">เลือกวัน</p>
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {dayOptions.map((d) => (
                  <button
                    key={d.date}
                    disabled={d.closed}
                    onClick={() => { setDate(d.date); setTime(""); }}
                    className={cn(
                      "flex w-[68px] shrink-0 flex-col items-center rounded-2xl border-2 px-2 py-2.5 transition-all",
                      d.closed
                        ? "cursor-not-allowed border-stone-100 bg-stone-50 text-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-600"
                        : date === d.date
                          ? "border-amber-600 bg-amber-700 text-white shadow-sm dark:border-amber-500 dark:bg-amber-600 cursor-pointer"
                          : "border-stone-200 bg-white hover:border-amber-300 cursor-pointer dark:border-stone-800 dark:bg-stone-900"
                    )}
                  >
                    <span className="text-[11px] font-bold">{d.closed ? "หยุด" : d.label}</span>
                    <span className="text-lg font-extrabold leading-tight">{new Date(`${d.date}T00:00:00Z`).getUTCDate()}</span>
                    <span className="text-[11px] opacity-80">{WEEKDAYS_SHORT_TH[weekdayOf(d.date)]}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-stone-500" htmlFor="custom-date">หรือเลือกวันที่ต้องการ (ล่วงหน้าไม่เกิน {advanceDays} วัน):</label>
                <Input
                  id="custom-date"
                  type="date"
                  value={date}
                  min={todayBangkok()}
                  max={addDays(todayBangkok(), advanceDays)}
                  onChange={(e) => { setDate(e.target.value); setTime(""); }}
                  className="h-10 w-[170px]"
                />
              </div>
              <p className="mt-2 text-sm font-semibold text-stone-600 dark:text-stone-300">{formatThaiDate(date)}</p>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-stone-700 dark:text-stone-200">
                เลือกเวลา {service && <span className="font-medium text-stone-400">(บริการนี้ใช้เวลา {service.durationMin} นาที)</span>}
              </p>
              {slotsLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-stone-500"><Spinner /> กำลังเช็กคิวว่าง...</div>
              ) : closedReason ? (
                <Card className="p-5 text-center">
                  <Clock className="mx-auto h-8 w-8 text-amber-600" />
                  <p className="mt-2 font-bold text-stone-800 dark:text-stone-100">{closedReason}</p>
                  <p className="mt-1 text-sm text-stone-500">กรุณาเลือกวันอื่นจากแถบด้านบน</p>
                </Card>
              ) : slots.length === 0 ? (
                <p className="rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-500 dark:bg-stone-800">วันนี้ไม่มีช่วงเวลาที่ให้บริการแล้ว</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {slots.map((s) => (
                    <button
                      key={s.time}
                      disabled={!s.available}
                      onClick={() => setTime(s.time)}
                      className={cn(
                        "rounded-xl border px-2 py-2.5 text-center transition-all",
                        !s.available
                          ? "cursor-not-allowed border-stone-100 bg-stone-50 text-stone-300 line-through dark:border-stone-800 dark:bg-stone-900 dark:text-stone-600"
                          : time === s.time
                            ? "border-amber-600 bg-amber-700 font-bold text-white shadow-sm dark:bg-amber-600 cursor-pointer"
                            : "border-stone-200 bg-white hover:border-amber-400 cursor-pointer dark:border-stone-700 dark:bg-stone-900"
                      )}
                    >
                      <span className="block text-sm font-bold">{s.time}</span>
                      <span className={cn("block text-[10px]", time === s.time ? "text-white/85" : "text-stone-400 no-underline")}>
                        {s.available ? `ถึง ${s.endTime}` : s.reason || "เต็ม"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {slots.some((s: any) => s.available) && (
                <p className="mt-2 text-xs text-stone-400">
                  เวลาที่ขีดฆ่าคือช่วงที่เต็มหรือผ่านไปแล้ว • ระบบคำนวณเวลาสิ้นสุดจากระยะเวลาของบริการให้อัตโนมัติ
                </p>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-4 sm:grid-cols-5">
            <Card className="p-5 sm:col-span-3">
              <h3 className="font-extrabold text-stone-900 dark:text-white">ข้อมูลผู้จอง</h3>
              <div className="mt-4 space-y-4">
                <Field label="ชื่อผู้จอง *">
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อที่ใช้เข้ารับบริการ" className="pl-11" />
                  </div>
                </Field>
                <Field label="เบอร์โทรศัพท์ *">
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812345678" className="pl-11" inputMode="tel" />
                  </div>
                </Field>
                <Field label="หมายเหตุถึงร้าน (ถ้ามี)">
                  <div className="relative">
                    <StickyNote className="pointer-events-none absolute left-3.5 top-3.5 h-4.5 w-4.5 text-stone-400" />
                    <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="เช่น ต้องการทรงที่ดูแลง่าย, ผมเคยทำเคมีมา..." className="min-h-[84px] pl-11" />
                  </div>
                </Field>
              </div>
              {!user && (
                <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
                  คุณยังไม่ได้เข้าสู่ระบบ — กด "ยืนยันการจอง" แล้วระบบจะพาไปเข้าสู่ระบบก่อน ข้อมูลที่เลือกไว้จะไม่หาย
                </div>
              )}
            </Card>
            <Card className="h-fit border-amber-200 bg-amber-50/60 p-5 sm:col-span-2 dark:border-amber-900/50 dark:bg-amber-900/10">
              <h3 className="font-extrabold text-stone-900 dark:text-white">สรุปการจอง</h3>
              <div className="mt-3 space-y-2 text-sm">
                <Row label="บริการ" value={service?.name || "-"} />
                <Row label="ช่าง" value={barberId === "any" ? "ช่างที่ว่างที่สุด" : barber?.name || "-"} />
                <Row label="วันที่" value={formatThaiDate(date)} />
                <Row label="เวลา" value={time ? `${time} – ${service ? endOf(time, service.durationMin) : ""} น.` : "-"} />
                <div className="flex items-center justify-between border-t border-amber-200/70 pt-2 dark:border-amber-900/60">
                  <span className="font-semibold text-stone-500">ค่าบริการโดยประมาณ</span>
                  <span className="inline-flex items-center gap-1 text-base font-extrabold text-amber-700 dark:text-amber-400">
                    <Wallet className="h-4 w-4" /> {service ? fmtBaht(service.price) : "-"}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-stone-400">
                ชำระเงินที่ร้านหลังใช้บริการ • หากต้องการเปลี่ยนเวลา สามารถเลื่อนคิวได้จาก "คิวของฉัน" จนกว่าจะถึงเวลานัด
              </p>
            </Card>
          </div>
        )}
      </div>

      {/* ปุ่มล่าง */}
      <div className="mt-6 flex gap-2">
        {step > 1 && (
          <Button variant="outline" size="lg" onClick={() => { setStep((s) => s - 1); window.scrollTo({ top: 0 }); }} className="flex-1 sm:flex-none sm:px-8">
            <ArrowLeft className="h-5 w-5" /> ย้อนกลับ
          </Button>
        )}
        {step < 4 ? (
          <Button size="lg" onClick={goNext} className="flex-1">
            ถัดไป <ArrowRight className="h-5 w-5" />
          </Button>
        ) : (
          <Button size="lg" onClick={confirm} loading={submitting} className="flex-1">
            <CheckCircle2 className="h-5 w-5" /> ยืนยันการจอง
          </Button>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-stone-400">
        คิวของคุณจะถูกยืนยันทันทีเมื่อกดยืนยัน และป้องกันการจองซ้ำในช่วงเวลาเดียวกันโดยอัตโนมัติ
      </p>
      {/* ซ่อนตัวแปรไว้กันลืม */}
      <span className="hidden">{diffDays(date, todayBangkok())}</span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-stone-500">{label}</span>
      <span className="text-right font-semibold text-stone-800 dark:text-stone-100">{value}</span>
    </div>
  );
}

function endOf(time: string, dur: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + dur;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export default function BookPage() {
  return (
    <React.Suspense fallback={null}>
      <BookInner />
    </React.Suspense>
  );
}
