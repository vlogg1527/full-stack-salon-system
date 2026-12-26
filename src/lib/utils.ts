import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const fmtBaht = (n: number) => `฿${Number(n || 0).toLocaleString("th-TH")}`;

export function maskPhone(p?: string | null) {
  if (!p) return "-";
  return p;
}

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  confirmed: "ยืนยันแล้ว",
  completed: "ใช้บริการแล้ว",
  cancelled: "ยกเลิกแล้ว",
  no_show: "ลูกค้าไม่มา",
};

export const BOOKING_STATUS_TONE: Record<string, string> = {
  confirmed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  completed: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  cancelled: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
  no_show: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
};

export function initials(name: string) {
  const clean = (name || "?").trim();
  return clean.slice(0, 2).toUpperCase();
}
