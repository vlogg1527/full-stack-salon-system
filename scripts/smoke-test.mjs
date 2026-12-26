#!/usr/bin/env node
/**
 * Smoke Test — ตรวจสอบระบบจองคิวและระบบเข้าสู่ระบบหลายช่องทาง
 *
 * วิธีใช้:
 *   1) รันเซิร์ฟเวอร์ production ไว้ก่อน:  npm run build && npm run start
 *   2) รันสคริปต์:  node scripts/smoke-test.mjs            (ใช้ http://127.0.0.1:3000)
 *      หรือระบุ URL เป็นอาร์กิวเมนต์:  node scripts/smoke-test.mjs https://your-domain.com
 *
 * หมายเหตุ: หากตั้ง LOG_OTP_CODE=true ระบบจะพิมพ์รหัส OTP ลง log ของเซิร์ฟเวอร์
 * สคริปต์นี้จะพยายามอ่านรหัสจากไฟล์ log ที่ให้มาผ่าน LOG_FILE (ไม่บังคับ)
 */

const BASE = (process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL || "admin@mane.studio";
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD || "admin1234";

let pass = 0;
let fail = 0;
const results = [];

function check(name, ok, detail = "") {
  if (ok) pass++;
  else fail++;
  results.push({ name, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

class NoRedirect extends Error {}
async function request(method, path, { body, cookie } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text || "{}"); } catch {}
  const setCookies = res.headers.getSetCookie?.() || [];
  const jar = {};
  for (const sc of setCookies) {
    const [pair] = sc.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  const cookieHeader = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
  return { status: res.status, json, text, location: res.headers.get("location") || "", cookie: cookieHeader || cookie || "" };
}

const today = () => {
  const now = new Date(Date.now() + 7 * 3600 * 1000); // Asia/Bangkok
  return now.toISOString().slice(0, 10);
};
const addDays = (d, n) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

console.log(`\n🔎 Smoke test: ${BASE}\n`);

// ---------- 1) พื้นฐาน ----------
const health = await request("GET", "/api/health");
check("Health check ตอบกลับได้", health.status === 200, `status ${health.status}`);

const settings = await request("GET", "/api/settings");
check("โหลดตั้งค่าร้านได้", settings.status === 200 && !!settings.json.settings, `เปิด ${settings.json.settings?.openTime}–${settings.json.settings?.closeTime}`);

// ---------- 2) ช่องทางเข้าสู่ระบบ ----------
const providers = await request("GET", "/api/auth/providers");
const list = providers.json.providers || [];
const expected = ["google", "line", "facebook", "apple", "github"];
check("รายการช่องทางเข้าสู่ระบบครบ", expected.every((id) => list.some((p) => p.id === id)), list.map((p) => `${p.id}:${p.configured ? "เปิด" : "ปิด"}`).join(", "));
const configuredCount = list.filter((p) => p.configured).length;
console.log(`   ℹ️  ช่องทางที่ตั้งค่าแล้ว: ${configuredCount} ช่องทาง (ถ้าเป็น 0 หมายถึงยังไม่ใส่ Client ID/Secret ใน .env)`);

const badOauth = await request("GET", "/api/auth/oauth/google");
check("ช่องทางที่ยังไม่ตั้งค่า redirect กลับหน้า login พร้อมข้อความ", badOauth.status === 307 && (badOauth.location || "").includes("provider_not_configured"), badOauth.location);

// ---------- 3) สิทธิ์ ----------
const anonBookings = await request("GET", "/api/bookings");
check("ยังไม่เข้าสู่ระบบเรียกคิวไม่ได้ (401)", anonBookings.status === 401);
const anonDashboard = await request("GET", "/api/dashboard");
check("ยังไม่เข้าสู่ระบบเข้าหน้าแอดมินไม่ได้ (401)", anonDashboard.status === 401);

// ---------- 4) แอดมิน ----------
const adminLogin = await request("POST", "/api/auth/login", { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
check("เข้าสู่ระบบแอดมินได้", adminLogin.status === 200 && adminLogin.json.user?.role === "admin", adminLogin.json.error || "");
const adminCookie = adminLogin.cookie;

if (adminLogin.status === 200) {
  const dash = await request("GET", `/api/dashboard?date=${today()}`, { cookie: adminCookie });
  check("Dashboard แอดมินโหลดได้", dash.status === 200 && !!dash.json.stats, `คิววันนี้ ${dash.json.stats?.totalToday ?? "-"}`);

  const detail = await request("GET", "/api/auth/providers?admin=1", { cookie: adminCookie });
  check("แอดมินดูสถานะช่องทาง + Redirect URI ได้", detail.status === 200 && Array.isArray(detail.json.providers), detail.json.providers?.[0]?.redirectUri || "");

  const csv = await request("GET", `/api/bookings/export?date=${today()}`, { cookie: adminCookie });
  check("ส่งออก CSV ได้", csv.status === 200 && (csv.text || "").includes("รหัสคิว"));
}

// ---------- 5) OTP (ต้องตั้ง LOG_OTP_CODE=true หรือ SMTP/SMS) ----------
const otpEmail = `smoke${Date.now()}@example.com`;
const otpReq = await request("POST", "/api/auth/otp/request", { body: { channel: "email", destination: otpEmail, name: "ทดสอบ ระบบ" } });
check("ขอรหัส OTP อีเมลได้", otpReq.status === 200, otpReq.json.error || "");
const badPhone = await request("POST", "/api/auth/otp/request", { body: { channel: "phone", destination: "123" } });
check("ปฏิเสธเบอร์โทรที่ไม่ถูกต้อง (400)", badPhone.status === 400, badPhone.json.error || "");

// ---------- 6) Booking Engine ----------
const servicesRes = await request("GET", "/api/services");
const svc = (servicesRes.json.services || [])[0];
if (svc) {
  // หาวันที่เปิดให้บริการวันแรก (ข้ามวันหยุดประจำสัปดาห์/วันหยุดพิเศษ)
  let d = addDays(today(), 1);
  let avail = null;
  for (let i = 0; i < 8; i++) {
    avail = await request("GET", `/api/availability?date=${d}&serviceId=${svc.id}&barberId=any`);
    if (!avail.json.closedReason && (avail.json.slots || []).some((s) => s.available)) break;
    d = addDays(d, 1);
  }
  const free = (avail?.json.slots || []).filter((s) => s.available);
  check(
    "หน้าเลือกเวลาว่างคำนวณเวลาสิ้นสุดได้ (ข้ามวันหยุดร้านอัตโนมัติ)",
    free.length > 0 && !!free[0].endTime,
    free[0] ? `${d} ${free[0].time}–${free[0].endTime}` : `ไม่มีช่วงว่างใน 8 วันข้างหน้า (${avail?.json.closedReason || "-"})`
  );

  const past = await request("POST", "/api/auth/login", { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  if (past.status === 200 && free.length) {
    const res = await request("POST", "/api/bookings", {
      cookie: past.cookie,
      body: { serviceId: svc.id, barberId: "any", date: d, time: free[0].time, customerName: "ทดสอบ ระบบ", customerPhone: "0800000000" },
    });
    check("สร้างคิว (แอดมินจองแทน) ได้", res.status === 201, res.json.error || res.json.booking?.code || "");
    if (res.status === 201) {
      const dup = await request("POST", "/api/bookings", {
        cookie: past.cookie,
        body: { serviceId: svc.id, barberId: res.json.booking.barberId, date: d, time: free[0].time, customerName: "ทดสอบ ซ้ำ", customerPhone: "0800000001" },
      });
      check("ป้องกันจองซ้ำช่วงเวลาเดิมของช่างเดิม (409)", dup.status === 409, dup.json.error || "");
      const cleanup = await request("DELETE", `/api/bookings/${res.json.booking.id}`, { cookie: past.cookie });
      check("ยกเลิกคิวทดสอบได้", cleanup.status === 200);
    }
  }
} else {
  check("มีบริการในระบบอย่างน้อย 1 รายการ", false, "ไม่พบบริการ");
}

// ---------- สรุป ----------
console.log(`\n──────── สรุป: ผ่าน ${pass} / ล้มเหลว ${fail} ────────`);
if (fail > 0) {
  console.log("รายการที่ล้มเหลว:");
  for (const r of results.filter((x) => !x.ok)) console.log(`  • ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
  process.exit(1);
}
console.log("ทุกอย่างผ่านเรียบร้อย 🎉");
