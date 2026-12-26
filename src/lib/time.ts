// Helpers สำหรับเขตเวลา Asia/Bangkok (UTC+7) — ห้ามพึ่ง timezone ของเซิร์ฟเวอร์
export const TZ = "Asia/Bangkok";

export function bangkokParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${hour}:${parts.minute}`,
    hour: hour,
    minute: parts.minute,
    weekdayShort: parts.weekday,
  };
}

export const todayBangkok = () => bangkokParts().date;
export const nowTimeBangkok = () => bangkokParts().time.slice(0, 5);

export function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`).getTime();
  const db = new Date(`${b}T00:00:00Z`).getTime();
  return Math.round((da - db) / 86400000);
}

/** 0 = อาทิตย์ ... 6 = เสาร์ (ตาม JS) */
export function weekdayOf(dateStr: string): number {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay();
}

export const WEEKDAYS_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
export const WEEKDAYS_SHORT_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

export function timeToMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}
export function minToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export function formatThaiDate(dateStr: string, withWeekday = true): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00Z`);
  const y = d.getUTCFullYear() + 543;
  const base = `${d.getUTCDate()} ${MONTHS_TH[d.getUTCMonth()]} ${y}`;
  return withWeekday ? `วัน${WEEKDAYS_TH[d.getUTCDay()]}ที่ ${base}` : base;
}

export function formatThaiDateShort(dateStr: string): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS_TH[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`;
}

export function formatThaiDateTime(iso: string | Date): string {
  try {
    const d = typeof iso === "string" ? new Date(iso) : iso;
    const p = bangkokParts(d);
    return `${formatThaiDateShort(p.date)} ${p.time.slice(0, 5)} น.`;
  } catch {
    return "-";
  }
}

/** เปรียบเทียบว่าคู่วัน-เวลา (Bangkok) อยู่ในอดีตหรือไม่ */
export function isPastSlot(dateStr: string, time: string): boolean {
  const today = todayBangkok();
  if (dateStr < today) return true;
  if (dateStr === today && time <= nowTimeBangkok()) return true;
  return false;
}

export function isFutureSlot(dateStr: string, time: string): boolean {
  return !isPastSlot(dateStr, time);
}

export function monthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}
