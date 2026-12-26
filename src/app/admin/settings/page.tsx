"use client";
import * as React from "react";
import { Settings, Clock, CalendarOff, UserX, Trash2, Store, Gauge, Save, Link2, CheckCircle2, XCircle, Copy } from "lucide-react";
import { Card, Button, Input, Textarea, Field, Spinner, Badge } from "@/components/ui";
import { AdminGuard } from "@/components/admin";
import { WEEKDAYS_TH, todayBangkok, formatThaiDate } from "@/lib/time";
import { toast } from "sonner";

export default function AdminSettingsPage() {
  return (
    <AdminGuard>
      <SettingsInner />
    </AdminGuard>
  );
}

function SettingsInner() {
  const [settings, setSettings] = React.useState<any>(null);
  const [holidays, setHolidays] = React.useState<any[]>([]);
  const [daysOff, setDaysOff] = React.useState<any[]>([]);
  const [barbers, setBarbers] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [holidayDate, setHolidayDate] = React.useState(todayBangkok());
  const [holidayName, setHolidayName] = React.useState("วันหยุดร้าน");
  const [offBarberId, setOffBarberId] = React.useState("");
  const [offDate, setOffDate] = React.useState(todayBangkok());
  const [offReason, setOffReason] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [s, h, b] = await Promise.all([
        fetch("/api/settings").then((r) => r.json()),
        fetch("/api/holidays").then((r) => r.json()),
        fetch("/api/barbers?all=1").then((r) => r.json()),
      ]);
      setSettings(s.settings);
      setHolidays(h.holidays || []);
      setDaysOff(h.daysOff || []);
      setBarbers(b.barbers || []);
      if ((b.barbers || [])[0] && !offBarberId) setOffBarberId(b.barbers[0].id);
    } catch {
      toast.error("โหลดข้อมูลตั้งค่าไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line

  React.useEffect(() => { load(); }, [load]);

  if (loading || !settings) return <Spinner />;

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setSettings((s: any) => ({ ...s, [k]: e.target.value }));

  const toggleWeekday = (d: number) => {
    setSettings((s: any) => ({
      ...s,
      closedWeekdays: (s.closedWeekdays || []).includes(d)
        ? (s.closedWeekdays || []).filter((x: number) => x !== d)
        : [...(s.closedWeekdays || []), d].sort(),
    }));
  };

  const saveSettings = async () => {
    if (!/^\d{2}:\d{2}$/.test(settings.openTime) || !/^\d{2}:\d{2}$/.test(settings.closeTime))
      return toast.error("รูปแบบเวลาเปิด-ปิดร้านไม่ถูกต้อง");
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: settings.shopName, phone: settings.phone, address: settings.address,
          openTime: settings.openTime, closeTime: settings.closeTime,
          slotIntervalMin: Number(settings.slotIntervalMin), maxBookingsPerDay: Number(settings.maxBookingsPerDay),
          advanceDays: Number(settings.advanceDays), closedWeekdays: settings.closedWeekdays || [],
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "บันทึกไม่สำเร็จ");
      setSettings(d.settings);
      toast.success("บันทึกตั้งค่าร้านเรียบร้อย มีผลกับการจองทันที");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const addHoliday = async () => {
    try {
      const res = await fetch("/api/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "shop", date: holidayDate, name: holidayName || "วันหยุดร้าน" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "บันทึกไม่สำเร็จ");
      toast.success("เพิ่มวันหยุดร้านเรียบร้อย");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const addDayOff = async () => {
    if (!offBarberId) return toast.error("กรุณาเลือกช่าง");
    try {
      const res = await fetch("/api/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "barber", barberId: offBarberId, date: offDate, reason: offReason || "หยุดพัก" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "บันทึกไม่สำเร็จ");
      toast.success("บันทึกวันหยุดช่างเรียบร้อย");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const removeEntry = async (type: string, id: string) => {
    if (!confirm("ลบรายการวันหยุดนี้? ลูกค้าจะจองวันดังกล่าวได้อีกครั้ง")) return;
    try {
      const res = await fetch(`/api/holidays?type=${type}&id=${id}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "ลบไม่สำเร็จ");
      toast.success("ลบรายการเรียบร้อย");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const upcomingHolidays = holidays.filter((h) => h.holidayDate >= todayBangkok());
  const upcomingOffs = daysOff.filter((o) => o.offDate >= todayBangkok());

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-white">
          <Settings className="h-7 w-7 text-amber-700 dark:text-amber-400" /> ตั้งค่าร้าน & วันหยุด
        </h1>
        <p className="mt-0.5 text-sm text-stone-500">เวลาเปิด-ปิด จำนวนคิวที่รองรับต่อวัน วันหยุดประจำสัปดาห์ วันหยุดร้าน และวันหยุดช่าง — มีผลกับหน้าเช็กคิวว่างทันที</p>
      </div>

      {/* ข้อมูลร้านและเวลา */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
          <Store className="h-5 w-5 text-amber-700" /> ข้อมูลร้านและเวลาให้บริการ
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="ชื่อร้าน">
            <Input value={settings.shopName} onChange={set("shopName")} />
          </Field>
          <Field label="เบอร์โทรศัพท์ร้าน">
            <Input value={settings.phone || ""} onChange={set("phone")} placeholder="02-123-4567" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="ที่อยู่ร้าน">
              <Textarea value={settings.address || ""} onChange={set("address")} className="min-h-[64px]" placeholder="ที่อยู่สำหรับลูกค้า" />
            </Field>
          </div>
          <Field label="เวลาเปิดร้าน *">
            <Input type="time" value={settings.openTime} onChange={set("openTime")} />
          </Field>
          <Field label="เวลาปิดร้าน *">
            <Input type="time" value={settings.closeTime} onChange={set("closeTime")} />
          </Field>
        </div>

        <div className="mt-5">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">
            <Clock className="h-4 w-4 text-amber-700" /> วันหยุดประจำสัปดาห์ (ร้านปิดทุกสัปดาห์)
          </p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS_TH.map((label, d) => {
              const on = (settings.closedWeekdays || []).includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleWeekday(d)}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold cursor-pointer ${on ? "bg-rose-600 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"}`}
                >
                  {on ? "หยุด " : ""}วัน{label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-stone-400">เช่น ร้านหยุดทุกวันอังคาร — ระบบจะไม่เปิดให้จองในวันนั้นโดยอัตโนมัติ</p>
        </div>
      </Card>

      {/* ขีดความสามารถในการรับคิว */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
          <Gauge className="h-5 w-5 text-amber-700" /> จำนวนคิวที่รองรับ & ช่วงเวลา
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="คิวสูงสุดต่อวัน (คิว)" hint="เมื่อครบจำนวนนี้ วันนั้นจะจองไม่ได้อีก">
            <Input type="number" min={1} value={settings.maxBookingsPerDay} onChange={set("maxBookingsPerDay")} />
          </Field>
          <Field label="จองล่วงหน้าได้สูงสุด (วัน)" hint="ลูกค้าเลือกวันได้ไกลถึงวันนี้ + จำนวนนี้">
            <Input type="number" min={1} max={180} value={settings.advanceDays} onChange={set("advanceDays")} />
          </Field>
          <Field label="ช่วงเวลาเริ่มคิว (นาที)" hint="เช่น 30 = เริ่มคิวทุกครึ่งชั่วโมง">
            <Input type="number" min={5} step={5} value={settings.slotIntervalMin} onChange={set("slotIntervalMin")} />
          </Field>
        </div>
        <Button className="mt-5 w-full sm:w-auto" loading={saving} onClick={saveSettings}>
          <Save className="h-4 w-4" /> บันทึกตั้งค่าร้านทั้งหมด
        </Button>
      </Card>

      {/* สถานะช่องทางเข้าสู่ระบบ */}
      <OAuthStatusCard />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* วันหยุดร้าน */}
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
            <CalendarOff className="h-5 w-5 text-rose-600" /> วันหยุดพิเศษของร้าน
          </h2>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input type="date" value={holidayDate} min={todayBangkok()} onChange={(e) => setHolidayDate(e.target.value)} className="sm:flex-1" />
            <Input value={holidayName} onChange={(e) => setHolidayName(e.target.value)} placeholder="เช่น วันหยุดสงกรานต์" className="sm:flex-1" />
            <Button onClick={addHoliday} className="shrink-0">เพิ่มวันหยุด</Button>
          </div>
          <div className="mt-4 space-y-2">
            {upcomingHolidays.length === 0 ? (
              <p className="rounded-xl bg-stone-50 px-3.5 py-3 text-sm text-stone-400 dark:bg-stone-800">ยังไม่มีวันหยุดพิเศษล่วงหน้า</p>
            ) : (
              upcomingHolidays.map((h) => (
                <div key={h.id} className="flex items-center gap-2 rounded-xl border border-stone-100 px-3.5 py-2.5 dark:border-stone-800">
                  <div className="flex-1">
                    <p className="text-sm font-bold text-stone-800 dark:text-stone-100">{h.name}</p>
                    <p className="text-xs text-stone-400">{formatThaiDate(h.holidayDate)}</p>
                  </div>
                  <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">ร้านหยุด</Badge>
                  <button onClick={() => removeEntry("shop", h.id)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 cursor-pointer dark:hover:bg-stone-800" aria-label="ลบวันหยุด">
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* วันหยุดช่าง */}
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
            <UserX className="h-5 w-5 text-amber-700" /> วันหยุดรายช่าง
          </h2>
          <div className="mt-4 grid gap-2">
            <select
              value={offBarberId}
              onChange={(e) => setOffBarberId(e.target.value)}
              className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="">— เลือกช่าง —</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input type="date" value={offDate} min={todayBangkok()} onChange={(e) => setOffDate(e.target.value)} className="sm:flex-1" />
              <Input value={offReason} onChange={(e) => setOffReason(e.target.value)} placeholder="เหตุผล (เช่น หยุดพัก)" className="sm:flex-1" />
              <Button onClick={addDayOff} className="shrink-0">บันทึกวันหยุดช่าง</Button>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {upcomingOffs.length === 0 ? (
              <p className="rounded-xl bg-stone-50 px-3.5 py-3 text-sm text-stone-400 dark:bg-stone-800">ยังไม่มีวันหยุดช่างล่วงหน้า</p>
            ) : (
              upcomingOffs.map((o) => (
                <div key={o.id} className="flex items-center gap-2 rounded-xl border border-stone-100 px-3.5 py-2.5 dark:border-stone-800">
                  <div className="flex-1">
                    <p className="text-sm font-bold text-stone-800 dark:text-stone-100">{o.barberName}</p>
                    <p className="text-xs text-stone-400">{formatThaiDate(o.offDate)}{o.reason ? ` • ${o.reason}` : ""}</p>
                  </div>
                  <button onClick={() => removeEntry("barber", o.id)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 cursor-pointer dark:hover:bg-stone-800" aria-label="ลบวันหยุดช่าง">
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <p className="text-xs leading-relaxed text-stone-400">
        * การเปลี่ยนแปลงจะมีผลกับหน้าเลือกเวลาว่างและตอนยืนยันการจองทันที (Booking Engine จะตรวจซ้ำทุกครั้ง) —
        คิวเดิมที่จองไว้แล้วในวันหยุดใหม่จะไม่ถูกลบโดยอัตโนมัติ เจ้าของร้านควรติดต่อลูกค้าเพื่อเลื่อนคิวเหล่านั้น
      </p>
    </div>
  );
}


function OAuthStatusCard() {
  const [info, setInfo] = React.useState<any>(null);
  React.useEffect(() => {
    fetch("/api/auth/providers?admin=1")
      .then((r) => r.json())
      .then((d) => setInfo(d))
      .catch(() => {});
  }, []);
  if (!info) return null;
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success("คัดลอก Redirect URI แล้ว"); }
    catch { toast.info("คัดลอกอัตโนมัติไม่ได้ กรุณากดค้างเพื่อคัดลอกข้อความเอง"); }
  };
  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
        <Link2 className="h-5 w-5 text-amber-700" /> ช่องทางการเข้าสู่ระบบ (Google / LINE / อื่น ๆ)
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-stone-400">
        เปิดใช้ช่องทางใดแล้วบ้าง และ Redirect URI ที่ต้องนำไปลงทะเบียนใน Console ของผู้ให้บริการแต่ละราย
        (ค่า Client Secret และรหัสผ่านเซิร์ฟเวอร์จะไม่แสดงในหน้านี้)
      </p>
      <div className="mt-3 space-y-2">
        {(info.providers || []).map((pr: any) => (
          <div key={pr.id} className="flex flex-col gap-1.5 rounded-xl border border-stone-100 px-3.5 py-2.5 dark:border-stone-800 sm:flex-row sm:items-center">
            <span className="flex items-center gap-2 text-sm font-bold text-stone-800 dark:text-stone-100 sm:w-40 sm:shrink-0">
              {pr.configured
                ? <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
                : <XCircle className="h-4.5 w-4.5 text-stone-300 dark:text-stone-600" />}
              {pr.label}
            </span>
            <code className="flex-1 truncate rounded-lg bg-stone-100 px-2 py-1 text-[11px] text-stone-500 dark:bg-stone-800 dark:text-stone-400">{pr.redirectUri}</code>
            <button type="button" onClick={() => copy(pr.redirectUri)} className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-stone-800">
              <Copy className="h-3.5 w-3.5" /> คัดลอก
            </button>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${pr.configured ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-100 text-stone-400 dark:bg-stone-800"}`}>
              {pr.configured ? "เปิดใช้แล้ว" : "ยังไม่ตั้งค่า"}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${info.smtpConfigured ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-100 text-stone-500 dark:bg-stone-800"}`}>
          อีเมล OTP / ลืมรหัสผ่าน (SMTP): {info.smtpConfigured ? "พร้อมใช้" : "ยังไม่ตั้งค่า"}
        </span>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${info.smsConfigured ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-100 text-stone-500 dark:bg-stone-800"}`}>
          SMS OTP (Twilio/Webhook): {info.smsConfigured ? "พร้อมใช้" : "ยังไม่ตั้งค่า"}
        </span>
      </div>
      <p className="mt-2 text-[11px] text-stone-400">วิธีตั้งค่าแต่ละช่องทางดูได้ใน README หัวข้อ "เข้าสู่ระบบหลายช่องทาง (OAuth/OTP)"</p>
    </Card>
  );
}
