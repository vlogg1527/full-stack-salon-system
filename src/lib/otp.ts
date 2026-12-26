import crypto from "crypto";
import nodemailer from "nodemailer";
import { db } from "@/db";
import { loginCodes, users } from "@/db/schema";
import { eq, and, isNull, desc, sql } from "drizzle-orm";

// ============================================================
// OTP (อีเมล / เบอร์โทร) + รหัสรีเซ็ตรหัสผ่าน
// - เก็บเฉพาะ HMAC hash ของรหัส ไม่เก็บรหัสจริง
// - ส่งทาง SMTP (อีเมล) / Twilio หรือ Webhook (SMS) ตาม ENV ที่ตั้งค่า
// - ถ้ายังไม่ตั้งค่าช่องทางส่ง ระบบจะตอบกลับชัดเจน (และพิมพ์รหัสลง server log
//   เฉพาะเมื่อ NODE_ENV ไม่ใช่ production หรือตั้ง LOG_OTP_CODE=true)
// ============================================================

const SECRET = process.env.AUTH_SECRET || "mane-studio-dev-secret-change-me";
export const OTP_TTL_MIN = 5;
const MAX_ATTEMPTS = 5;

export function normalizeEmail(v: string) {
  return (v || "").trim().toLowerCase();
}

export function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

/** ทำให้เบอร์ไทยเป็นรูปแบบ 0XXXXXXXXX (รองรับ +66 / 66 นำหน้า) */
export function normalizeThaiPhone(v: string): string | null {
  let d = (v || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+66")) d = "0" + d.slice(3);
  else if (d.startsWith("66") && d.length === 11) d = "0" + d.slice(2);
  d = d.replace(/\D/g, "");
  if (/^0\d{9}$/.test(d)) return d;
  return null;
}

export function normalizePhoneForCompare(v: string | null | undefined): string {
  if (!v) return "";
  return normalizeThaiPhone(v) || v.replace(/\D/g, "");
}

function hashCode(channel: string, destination: string, purpose: string, code: string) {
  return crypto.createHmac("sha256", SECRET).update(`${channel}:${destination}:${purpose}:${code}`).digest("hex");
}

function codesEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

const shouldLogOtp = () => process.env.NODE_ENV !== "production" || process.env.LOG_OTP_CODE === "true";

export function smtpConfigured() {
  return !!(process.env.SMTP_HOST && (process.env.MAIL_FROM || process.env.SMTP_FROM));
}
export function smsServiceConfigured() {
  const twilio = !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_FROM));
  const webhook = !!process.env.SMS_WEBHOOK_URL;
  return twilio || webhook;
}

async function sendEmailOtp(to: string, code: string, purpose: string) {
  const subject = purpose === "reset" ? "รหัสตั้งรหัสผ่านใหม่ - Mane Studio" : "รหัสเข้าสู่ระบบ - Mane Studio";
  const text =
    `รหัสของคุณคือ ${code}\n\n` +
    `รหัสนี้ใช้ได้ภายใน ${OTP_TTL_MIN} นาที และใช้ได้ครั้งเดียว\n` +
    `หากไม่ได้ขอรหัสนี้ กรุณาเพิกเฉยต่ออีเมลนี้ (อย่าแจ้งรหัสให้ผู้อื่นทราบ)\n\nMane Studio เมน สตูดิโอ`;

  if (smtpConfigured()) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || "" } : undefined,
    });
    await transporter.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_FROM,
      to,
      subject,
      text,
    });
    return "smtp";
  }
  if (shouldLogOtp()) {
    console.log(`[OTP-DEV] ส่งอีเมลไป ${to} (${purpose}) รหัส=${code}`);
    return "log";
  }
  throw new Error("ระบบส่งอีเมล (SMTP) ยังไม่ได้ถูกตั้งค่าในเซิร์ฟเวอร์ กรุณาติดต่อเจ้าของร้าน หรือใช้การเข้าสู่ระบบด้วย Google/LINE แทน");
}

async function sendSmsOtp(phone: string, code: string, purpose: string) {
  const message =
    purpose === "reset"
      ? `Mane Studio: รหัสตั้งรหัสผ่านใหม่ของคุณคือ ${code} (ใช้ได้ ${OTP_TTL_MIN} นาที) อย่าแจ้งรหัสนี้กับผู้อื่น`
      : `Mane Studio: รหัสเข้าสู่ระบบของคุณคือ ${code} (ใช้ได้ ${OTP_TTL_MIN} นาที) อย่าแจ้งรหัสนี้กับผู้อื่น`;

  // Twilio
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_FROM || "";
  if (sid && token && from) {
    const toIntl = phone.startsWith("0") ? "+66" + phone.slice(1) : phone;
    const form = new URLSearchParams({ To: toIntl, From: from, Body: message });
    const basic = Buffer.from(`${sid}:${token}`).toString("base64");
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!res.ok) throw new Error("ส่ง SMS ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    return "twilio";
  }

  // Generic webhook (เช่นผู้ให้บริการ SMS ในไทยที่รับ POST JSON)
  const webhook = process.env.SMS_WEBHOOK_URL;
  if (webhook) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.SMS_WEBHOOK_TOKEN) headers["Authorization"] = `Bearer ${process.env.SMS_WEBHOOK_TOKEN}`;
    const res = await fetch(webhook, {
      method: "POST",
      headers,
      body: JSON.stringify({ phone, to: phone, message, code, purpose }),
    });
    if (!res.ok) throw new Error("ส่ง SMS ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    return "webhook";
  }

  if (shouldLogOtp()) {
    console.log(`[OTP-DEV] ส่ง SMS ไป ${phone} (${purpose}) รหัส=${code}`);
    return "log";
  }
  throw new Error("ระบบส่ง SMS ยังไม่ได้ถูกตั้งค่าในเซิร์ฟเวอร์ กรุณาติดต่อเจ้าของร้าน หรือใช้การเข้าสู่ระบบด้วย Google/LINE แทน");
}

export interface RequestOtpResult { expiresInSec: number; via: string }

/** ขอรหัสใหม่: มี rate-limit (ห่างกันอย่างน้อย 45 วินาที, ไม่เกิน 8 ครั้ง/ชั่วโมง ต่อปลายทาง) */
export async function requestOtp(opts: {
  channel: "email" | "phone";
  destination: string;
  purpose: "login" | "reset";
  name?: string;
}): Promise<RequestOtpResult> {
  const { channel, destination, purpose } = opts;
  const since45 = new Date(Date.now() - 45 * 1000);
  const since1h = new Date(Date.now() - 60 * 60 * 1000);

  const recent = await db
    .select({ createdAt: loginCodes.createdAt })
    .from(loginCodes)
    .where(
      and(
        eq(loginCodes.channel, channel),
        eq(loginCodes.destination, destination),
        eq(loginCodes.purpose, purpose)
      )
    )
    .orderBy(desc(loginCodes.createdAt))
    .limit(20);

  if (recent.length && recent[0].createdAt > since45)
    throw new Error("เพิ่งส่งรหัสไปเมื่อครู่ กรุณารอประมาณ 1 นาทีแล้วลองขอรหัสใหม่อีกครั้ง");
  const inLastHour = recent.filter((r) => r.createdAt > since1h).length;
  if (inLastHour >= 8) throw new Error("ปลายทางนี้ขอรหัสเกินจำนวนครั้งที่กำหนดในชั่วโมงนี้ กรุณารอสักครู่แล้วลองใหม่");

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + OTP_TTL_MIN * 60 * 1000);

  // ทำให้รหัสเดิมของปลายทางเดียวกันหมดอายุทันที
  await db
    .update(loginCodes)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(loginCodes.channel, channel),
        eq(loginCodes.destination, destination),
        eq(loginCodes.purpose, purpose),
        isNull(loginCodes.usedAt)
      )
    );

  await db.insert(loginCodes).values({
    channel,
    destination,
    purpose,
    codeHash: hashCode(channel, destination, purpose, code),
    name: (opts.name || "").trim().slice(0, 100),
    expiresAt,
  });

  const via = channel === "email" ? await sendEmailOtp(destination, code, purpose) : await sendSmsOtp(destination, code, purpose);
  return { expiresInSec: OTP_TTL_MIN * 60, via };
}

/** ตรวจรหัส: สำเร็จแล้วใช้ได้ครั้งเดียว, ผิดเกิน 5 ครั้งรหัสนั้นใช้ไม่ได้อีก */
export async function verifyOtp(opts: {
  channel: "email" | "phone";
  destination: string;
  purpose: "login" | "reset";
  code: string;
}): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const code = (opts.code || "").trim();
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "กรุณากรอกรหัส 6 หลักให้ครบ" };

  const rows = await db
    .select()
    .from(loginCodes)
    .where(
      and(
        eq(loginCodes.channel, opts.channel),
        eq(loginCodes.destination, opts.destination),
        eq(loginCodes.purpose, opts.purpose),
        isNull(loginCodes.usedAt)
      )
    )
    .orderBy(desc(loginCodes.createdAt))
    .limit(1);
  const row = rows[0];
  if (!row) return { ok: false, error: "ไม่พบรหัสที่ขอล่าสุด กรุณากดขอรหัสใหม่อีกครั้ง" };
  if (row.expiresAt < new Date()) return { ok: false, error: "รหัสหมดอายุแล้ว กรุณาขอหัสใหม่" };
  if (row.attempts >= MAX_ATTEMPTS) {
    await db.update(loginCodes).set({ usedAt: new Date() }).where(eq(loginCodes.id, row.id));
    return { ok: false, error: "กรอกรหัสผิดเกินจำนวนครั้ง รหัสนี้ใช้ไม่ได้แล้ว กรุณาขอหัสใหม่" };
  }

  const expected = hashCode(opts.channel, opts.destination, opts.purpose, code);
  if (!codesEqual(expected, row.codeHash)) {
    await db.update(loginCodes).set({ attempts: row.attempts + 1 }).where(eq(loginCodes.id, row.id));
    const left = MAX_ATTEMPTS - (row.attempts + 1);
    return {
      ok: false,
      error: left > 0 ? `รหัสไม่ถูกต้อง (เหลือโอกาสลองอีก ${left} ครั้ง)` : "กรอกรหัสผิดเกินจำนวนครั้ง กรุณาขอหัสใหม่",
    };
  }

  await db.update(loginCodes).set({ usedAt: new Date() }).where(eq(loginCodes.id, row.id));
  return { ok: true, name: row.name || "" };
}

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0] || null;
}

export async function findUserByPhone(phone: string) {
  const target = normalizePhoneForCompare(phone);
  if (!target) return null;
  const rows = await db.select().from(users).where(sql`${users.phone} is not null and ${users.phone} <> ''`);
  return rows.find((u) => normalizePhoneForCompare(u.phone) === target) || null;
}
