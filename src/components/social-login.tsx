"use client";
import * as React from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export type ProviderInfo = { id: string; label: string; configured: boolean };

export function ProviderIcon({ id, className }: { id: string; className?: string }) {
  const cls = className || "h-5 w-5";
  switch (id) {
    case "google":
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l3.9 3c.9-2.8 3.6-4.9 6.8-4.9z" />
          <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.2-.8 2.8-2.4 3.9l3.7 2.9c2.3-2.2 3.7-5.2 3.7-8.9z" />
          <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.7.4-2.4l-3.9-3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l3.9-3z" />
          <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.8-5l-3.9 3C3.3 21.3 7.3 24 12 24z" />
        </svg>
      );
    case "line":
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect x="1" y="4" width="22" height="16" rx="5" fill="#currentColor" opacity="0" />
          <path
            fill="currentColor"
            d="M12 3C5.9 3 1 6.9 1 11.8c0 4.4 3.9 8.1 9.2 8.8.4.1.9.3 1 .6.1.3.1.8 0 1.1l-.1 1.5c0 .5.3.6.6.4 2.9-1.7 6.3-4.8 6.3-12.4C18 6.9 17.9 3 12 3z"
            transform="scale(0.92) translate(0.5 0.5)"
          />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case "apple":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12v-1h-1c-2.25 0-4.5 1.5-6 3.25-1.5-1.75-3.75-3.25-6-3.25H8v1c0 4 3 12 6 12 1.25 0 2.5-1.06 4-1.06Z" />
          <path d="M10 2c1 .5 2 2 2 5" />
        </svg>
      );
    case "github":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
          <path d="M9 18c-4.51 2-5-2-7-2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <path d="M2 12h20" />
        </svg>
      );
  }
}

const BRAND_BUTTON: Record<string, string> = {
  google: "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:hover:bg-stone-800",
  line: "bg-[#06C755] text-white hover:bg-[#05b04c] shadow-sm",
  facebook: "bg-[#1877F2] text-white hover:bg-[#166fe0] shadow-sm",
  apple: "bg-black text-white hover:bg-stone-900 dark:bg-white dark:text-black dark:hover:bg-stone-100 shadow-sm",
  github: "bg-[#24292F] text-white hover:bg-[#1b1f24] shadow-sm dark:bg-stone-800",
  custom: "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 dark:border-stone-600 dark:bg-stone-900 dark:text-white",
};

const BRAND_ICON_COLOR: Record<string, string> = {
  line: "text-white",
  facebook: "text-white",
  apple: "text-current",
  github: "text-white",
};

/**
 * ปุ่มเข้าสู่ระบบด้วยผู้ให้บริการภายนอก (Google/LINE/Facebook/Apple/GitHub/อื่นๆ)
 * - ช่องทางที่ตั้งค่า Client ID/Secret แล้ว: กดแล้ว redirect ไปผู้ให้บริการจริง
 * - ช่องทางที่ยังไม่ตั้งค่า: แสดงเป็นปุ่มปิดพร้อมป้าย "ยังไม่เปิดใช้" และอธิบายเมื่อกด
 */
export default function SocialLoginButtons({
  next,
  heading = "เข้าสู่ระบบด้วยช่องทางอื่น",
}: {
  next?: string | null;
  heading?: string;
}) {
  const [providers, setProviders] = React.useState<ProviderInfo[] | null>(null);

  React.useEffect(() => {
    fetch("/api/auth/providers")
      .then((r) => r.json())
      .then((d) => setProviders(d.providers || []))
      .catch(() => setProviders([]));
  }, []);

  const visible = (providers || []).filter((p) => p.configured || p.id !== "custom");
  const anyConfigured = visible.some((p) => p.configured);

  const handleDisabled = (p: ProviderInfo) => {
    toast.info(`${p.label} ยังไม่ได้เปิดใช้`, {
      description: `เจ้าของร้านต้องตั้งค่า Client ID/Secret ของ ${p.label} ในเซิร์ฟเวอร์ก่อน (ดูคู่มือใน README หัวข้อ "เข้าสู่ระบบหลายช่องทาง") ระหว่างนี้ใช้ อีเมล/รหัสผ่าน หรือ OTP แทนได้`,
      duration: 6000,
    });
  };

  const hrefFor = (p: ProviderInfo) => {
    const params = new URLSearchParams();
    if (next) params.set("next", next);
    const qs = params.toString();
    return `/api/auth/oauth/${p.id}${qs ? `?${qs}` : ""}`;
  };

  return (
    <div>
      <p className="mb-3 text-center text-xs font-bold uppercase tracking-wide text-stone-400">{heading}</p>
      {providers === null ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-11 animate-pulse rounded-xl bg-stone-100 dark:bg-stone-800" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((p) => {
            const base =
              "flex h-11 w-full items-center justify-center gap-2.5 rounded-xl px-4 text-sm font-bold transition-all active:scale-[0.99]";
            if (!p.configured) {
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleDisabled(p)}
                  className={cn(base, "cursor-not-allowed border border-dashed border-stone-300 bg-stone-50 text-stone-400 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-500")}
                  aria-disabled="true"
                >
                  <span className="opacity-60 grayscale">
                    <ProviderIcon id={p.id} className={cn("h-5 w-5", BRAND_ICON_COLOR[p.id])} />
                  </span>
                  ดำเนินการต่อด้วย {p.label}
                  <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                    ยังไม่เปิดใช้
                  </span>
                </button>
              );
            }
            return (
              <a key={p.id} href={hrefFor(p)} className={cn(base, BRAND_BUTTON[p.id] || BRAND_BUTTON.custom)}>
                <ProviderIcon id={p.id} className={cn("h-5 w-5 shrink-0", BRAND_ICON_COLOR[p.id])} />
                ดำเนินการต่อด้วย {p.label}
              </a>
            );
          })}
          {!anyConfigured && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-center text-xs leading-relaxed text-amber-800 dark:bg-amber-900/15 dark:text-amber-300">
              ขณะนี้ช่องทางข้างต้นยังไม่ได้เปิดใช้บนเซิร์ฟเวอร์นี้ (รอเจ้าของร้านตั้งค่า Client ID/Secret ของผู้ให้บริการ)
              <br />
              ใช้การเข้าสู่ระบบด้วย <b>อีเมล/รหัสผ่าน</b> หรือ <b>รหัส OTP</b> ด้านล่างได้ทันที
            </p>
          )}
        </div>
      )}
    </div>
  );
}
