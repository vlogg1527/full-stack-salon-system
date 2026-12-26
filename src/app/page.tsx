"use client";
import * as React from "react";
import Link from "next/link";
import { Scissors, Clock, Sparkles, UserRound, CalendarCheck2, Phone, MapPin, ArrowRight, BadgeCheck, Timer, Wallet } from "lucide-react";
import { Card, Button, Spinner, Avatar } from "@/components/ui";
import { fmtBaht, BOOKING_STATUS_LABEL } from "@/lib/utils";
import { todayBangkok, formatThaiDate, weekdayOf, WEEKDAYS_TH, nowTimeBangkok } from "@/lib/time";
import { useAuth } from "@/components/providers";

const HERO_IMG =
  "https://images.pexels.com/photos/3993320/pexels-photo-3993320.jpeg?auto=compress&cs=tinysrgb&dpr=1&fit=crop&h=627&w=1200";
const SALON_IMG_2 =
  "https://images.pexels.com/photos/7819732/pexels-photo-7819732.jpeg?auto=compress&cs=tinysrgb&dpr=1&fit=crop&h=627&w=1200";

export default function HomePage() {
  const { user } = useAuth();
  const [services, setServices] = React.useState<any[]>([]);
  const [barbers, setBarbers] = React.useState<any[]>([]);
  const [settings, setSettings] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [myNext, setMyNext] = React.useState<any>(null);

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
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    if (!user) return;
    fetch("/api/bookings")
      .then((r) => r.json())
      .then((d) => {
        const today = todayBangkok();
        const next = (d.bookings || [])
          .filter((b: any) => b.status === "confirmed" && b.bookingDate >= today)
          .sort((a: any, b: any) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`))[0];
        setMyNext(next || null);
      })
      .catch(() => {});
  }, [user]);

  const today = todayBangkok();
  const closedToday = settings?.closedWeekdays?.includes(weekdayOf(today));
  const nowT = nowTimeBangkok();
  const openNow = settings && !closedToday && nowT >= settings.openTime && nowT < settings.closeTime;

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-stone-900 text-white">
        <img src={HERO_IMG} alt="บรรยากาศร้านทำผม Mane Studio" className="h-[420px] w-full object-cover opacity-50 sm:h-[460px]" />
        <div className="absolute inset-0 bg-black/25" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
          <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Scissors className="h-3.5 w-3.5" /> {settings?.shopName || "Mane Studio เมน สตูดิโอ"}
          </span>
          <h1 className="max-w-xl text-3xl font-extrabold leading-tight sm:text-5xl">
            ผมสวยเป๊ะ
            <br />
            จองคิวง่ายใน 1 นาที
          </h1>
          <p className="mt-3 max-w-lg text-sm text-white/85 sm:text-base">
            เลือกบริการ เลือกช่างที่ไว้ใจ และเลือกเวลาที่สะดวก ระบบจะเช็กคิวว่างให้อัตโนมัติ ไม่ต้องรอนานหน้าร้าน
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/book">
              <Button size="lg" className="bg-amber-500 text-stone-950 hover:bg-amber-400">
                <CalendarCheck2 className="h-5 w-5" /> จองคิวเลย
              </Button>
            </Link>
            <a href="#services">
              <Button size="lg" variant="outline" className="border-white/40 bg-white/10 text-white backdrop-blur hover:bg-white/20">
                ดูบริการและราคา
              </Button>
            </a>
          </div>
          {settings && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/90 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${openNow ? "bg-emerald-400" : "bg-rose-400"}`} />
                {closedToday ? `วันนี้ร้านหยุด (${WEEKDAYS_TH[weekdayOf(today)]})` : openNow ? "กำลังเปิดให้บริการ" : "ขณะนี้ร้านปิด"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> เปิด {settings.openTime} – {settings.closeTime} น. ทุกวัน
              </span>
            </div>
          )}
        </div>
      </section>

      {/* คิวถัดไปของฉัน */}
      {user && myNext && (
        <Link href="/my-bookings" className="block">
          <Card className="flex items-center gap-4 border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-900/10">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-700 text-white dark:bg-amber-600">
              <CalendarCheck2 className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-amber-700 dark:text-amber-400">คิวถัดไปของคุณ • {myNext.code}</p>
              <p className="truncate font-bold text-stone-900 dark:text-white">
                {myNext.serviceName} กับ {myNext.barberName}
              </p>
              <p className="text-sm text-stone-500">
                {formatThaiDate(myNext.bookingDate)} เวลา {myNext.startTime} น.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-amber-700" />
          </Card>
        </Link>
      )}

      {/* ขั้นตอนการจอง */}
      <section>
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">จองคิวง่าย ๆ 4 ขั้นตอน</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { icon: Sparkles, title: "1. เลือกบริการ", desc: "ตัด ทำสี ดัด ยืด บำรุงผม" },
            { icon: UserRound, title: "2. เลือกช่าง", desc: "ช่างประจำตัวหรือช่างที่ว่างที่สุด" },
            { icon: Clock, title: "3. เลือกวันเวลา", desc: "เห็นคิวว่างแบบเรียลไทม์" },
            { icon: BadgeCheck, title: "4. ยืนยันการจอง", desc: "รับรหัสคิวทันที เช็กสถานะได้ตลอด" },
          ].map((s) => (
            <Card key={s.title} className="p-4">
              <s.icon className="h-6 w-6 text-amber-700 dark:text-amber-400" />
              <p className="mt-2 text-sm font-bold text-stone-900 dark:text-white">{s.title}</p>
              <p className="mt-0.5 text-xs text-stone-500">{s.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* บริการ */}
      <section id="services" className="scroll-mt-24">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">บริการของร้าน</h2>
            <p className="text-sm text-stone-500">ราคาชัดเจน ระยะเวลาแน่นอน จองแล้วจบในขั้นตอนเดียว</p>
          </div>
          <Link href="/book" className="shrink-0 text-sm font-bold text-amber-700 hover:underline dark:text-amber-400">
            จองคิว →
          </Link>
        </div>
        {loading ? (
          <Spinner />
        ) : services.length === 0 ? (
          <Card className="mt-4 p-8 text-center text-sm text-stone-500">ยังไม่มีบริการที่เปิดอยู่ กรุณาติดต่อร้าน</Card>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {services.map((s) => (
              <Card key={s.id} className="group p-4 transition-shadow hover:shadow-lg sm:p-5">
                <div className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                    style={{ backgroundColor: s.color || "#b45309" }}
                  >
                    <Scissors className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-stone-900 dark:text-white">{s.name}</p>
                      {s.category && (
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-500 dark:bg-stone-800">
                          {s.category}
                        </span>
                      )}
                    </div>
                    {s.description && <p className="mt-0.5 line-clamp-2 text-sm text-stone-500">{s.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      <span className="inline-flex items-center gap-1 font-extrabold text-amber-700 dark:text-amber-400">
                        <Wallet className="h-4 w-4" /> {fmtBaht(s.price)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-stone-500">
                        <Timer className="h-4 w-4" /> {s.durationMin} นาที
                      </span>
                    </div>
                  </div>
                </div>
                <Link href={`/book?service=${s.id}`} className="mt-3 block">
                  <Button variant="soft" className="w-full">
                    จองบริการนี้
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* ช่าง */}
      <section>
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">ช่างทำผมประจำร้าน</h2>
        <p className="text-sm text-stone-500">แต่ละท่านถนัดงานต่างกัน — เลือกช่างที่ถูกใจตอนจองได้เลย</p>
        {loading ? (
          <Spinner />
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {barbers.map((b) => (
              <Card key={b.id} className="p-4 text-center">
                <div className="flex justify-center">
                  <Avatar name={b.nickname || b.name} color={b.color} size={64} />
                </div>
                <p className="mt-2 font-bold text-stone-900 dark:text-white">{b.name}</p>
                {b.specialty && <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">{b.specialty}</p>}
                {b.bio && <p className="mt-1 line-clamp-2 text-xs text-stone-500">{b.bio}</p>}
                <Link href={`/book?barber=${b.id}`} className="mt-3 block">
                  <Button variant="outline" size="sm" className="w-full">
                    จองกับ{b.nickname || "ช่างท่านนี้"}
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* ข้อมูลร้าน */}
      <section className="grid gap-3 sm:grid-cols-5">
        <div className="relative overflow-hidden rounded-[24px] sm:col-span-2">
          <img src={SALON_IMG_2} alt="ช่างกำลังปรึกษาเรื่องทรงผมกับลูกค้า" className="h-full min-h-[220px] w-full object-cover" />
        </div>
        <Card className="p-5 sm:col-span-3">
          <h3 className="text-lg font-extrabold text-stone-900 dark:text-white">ข้อมูลร้าน</h3>
          <div className="mt-3 space-y-2.5 text-sm text-stone-600 dark:text-stone-300">
            <p className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              {settings?.address || "ดูที่ตั้งร้านได้จากเจ้าหน้าที่ โทรสอบถามได้ตลอดเวลาเปิดทำการ"}
            </p>
            <p className="flex gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              {settings?.phone || "-"}
            </p>
            <p className="flex gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              เปิดทุกวัน {settings?.openTime || "09:00"} – {settings?.closeTime || "20:00"} น.
              {settings?.closedWeekdays?.length > 0 &&
                ` (หยุดประจำ: ${settings.closedWeekdays.map((d: number) => WEEKDAYS_TH[d]).join(", ")})`}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/book">
              <Button>
                <CalendarCheck2 className="h-4 w-4" /> จองคิวตอนนี้
              </Button>
            </Link>
            {user?.role === "admin" ? (
              <Link href="/admin">
                <Button variant="outline">ไปหน้าแอดมิน</Button>
              </Link>
            ) : (
              <Link href={user ? "/my-bookings" : "/login"}>
                <Button variant="outline">{user ? "ดูคิวของฉัน" : "เข้าสู่ระบบเพื่อจองคิว"}</Button>
              </Link>
            )}
          </div>
          <p className="mt-3 text-xs text-stone-400">
            หมายเหตุ: {BOOKING_STATUS_LABEL.confirmed}แล้วทุกคิวที่จองผ่านระบบ • ยกเลิกหรือเลื่อนคิวล่วงหน้าได้จากเมนู "คิวของฉัน"
          </p>
        </Card>
      </section>
    </div>
  );
}
