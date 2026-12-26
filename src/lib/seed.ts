import { db } from "@/db";
import { users, services, barbers, barberServices, shopSettings } from "@/db/schema";
import { eq, count } from "drizzle-orm";
import { hashPassword } from "./auth";

let seeded = false;

/** สร้างข้อมูลเริ่มต้นของร้านจริง (บริการ/ช่าง/ตั้งค่า/แอดมิน) ครั้งแรกที่เปิดระบบ — แก้ไขได้ทั้งหมดในหน้าแอดมิน */
export async function ensureSeed() {
  if (seeded) return;
  try {
    const [s] = await db.select({ c: count() }).from(shopSettings);
    if (s.c === 0) {
      await db.insert(shopSettings).values({
        id: 1,
        shopName: "Mane Studio เมน สตูดิโอ",
        phone: "02-123-4567",
        address: "123 ถนนสุขุมวิท 21 แขวงคลองเตย เขตวัฒนา กรุงเทพฯ 10110",
        openTime: "09:00",
        closeTime: "20:00",
        slotIntervalMin: 30,
        maxBookingsPerDay: 40,
        advanceDays: 30,
        closedWeekdays: [2], // ปิดวันอังคาร
      });
    }

    const [uCount] = await db.select({ c: count() }).from(users);
    if (uCount.c === 0) {
      await db.insert(users).values({
        name: "เจ้าของร้าน (แอดมิน)",
        email: "admin@mane.studio",
        phone: "081-234-5678",
        passwordHash: hashPassword("admin1234"),
        role: "admin",
      });
    }

    const [svcCount] = await db.select({ c: count() }).from(services);
    if (svcCount.c === 0) {
      const data = [
        { name: "ตัดผมชาย", category: "ตัดผม", price: 250, durationMin: 45, color: "#b45309", description: "ตัดทรงตามต้องการ สระผมและจัดทรงเบื้องต้น" },
        { name: "ตัดผมหญิง", category: "ตัดผม", price: 450, durationMin: 60, color: "#be185d", description: "ตัดแต่งทรงผม สระและไดร์จัดทรง" },
        { name: "สระไดร์ / เซ็ตผม", category: "สระ-ไดร์", price: 200, durationMin: 30, color: "#0f766e", description: "สระผมพร้อมนวดศีรษะและไดร์จัดทรง" },
        { name: "ทำสีผม", category: "ทำสี", price: 1500, durationMin: 120, color: "#7c3aed", description: "ทำสีผมแฟชั่นหรือสีธรรมชาติ รวมทรีทเมนต์บำรุง" },
        { name: "ดัดผม", category: "ดัด-ยืด", price: 1200, durationMin: 90, color: "#0369a1", description: "ดัดลอนดิจิตอล/ดัดเย็น ให้ลอนสวยเป็นธรรมชาติ" },
        { name: "ยืดผมตรง", category: "ดัด-ยืด", price: 1800, durationMin: 120, color: "#334155", description: "ยืดผมตรงถาวร นุ่มลื่น ไม่ชี้ฟู" },
        { name: "ทรีทเมนต์เคราติน", category: "บำรุงผม", price: 600, durationMin: 45, color: "#15803d", description: "บำรุงล้ำลึก ฟื้นฟูผมแห้งเสียจากเคมี" },
        { name: "โกนหนวด แต่งหนวดเครา", category: "ตัดผม", price: 200, durationMin: 30, color: "#92400e", description: "โกนหนวดแบบดั้งเดิม ตกแต่งหนวดเคราให้คมกริบ" },
      ];
      await db.insert(services).values(
        data.map((d, i) => ({ ...d, sortOrder: i, isActive: true }))
      );
    }

    const [bCount] = await db.select({ c: count() }).from(barbers);
    if (bCount.c === 0) {
      const bData = [
        { name: "คุณแนน", nickname: "แนน", specialty: "ทำสี & ดัดผม", bio: "ช่างเจ้าของร้าน ประสบการณ์กว่า 10 ปี เชี่ยวชาญงานสีผมและดัดลอน", color: "#be185d", phone: "081-111-2222" },
        { name: "ช่างมิ้นท์", nickname: "มิ้นท์", specialty: "ตัดผมหญิง & ทรีทเมนต์", bio: "ถนัดตัดผมเลเยอร์และงานบำรุงผม ให้คำแนะนำดูแลเส้นผมที่บ้าน", color: "#0f766e", phone: "082-222-3333" },
        { name: "ช่างโอม", nickname: "โอม", specialty: "ตัดผมชาย & แต่งหนวด", bio: "สายบาร์เบอร์ตัวจริง ตัดทรงแฟชั่นชาย โกนหนวดแบบคลาสสิก", color: "#b45309", phone: "083-333-4444" },
        { name: "ช่างฝ้าย", nickname: "ฝ้าย", specialty: "ยืดผม & เซ็ตผม", bio: "มือเบา ใจเย็น งานยืดตรงและจัดทรงออกงานสวยกริบ", color: "#0369a1", phone: "084-444-5555" },
      ];
      const inserted = await db.insert(barbers).values(bData.map((b) => ({ ...b, isActive: true }))).returning();
      const allServices = await db.select().from(services);
      // ช่างโอมไม่ทำสี/ดัด/ยืด — คนอื่นทำได้ทุกบริการตามความถนัดหลัก
      const rels: { barberId: string; serviceId: string }[] = [];
      for (const b of inserted) {
        for (const svc of allServices) {
          if (b.nickname === "โอม" && ["ทำสีผม", "ดัดผม", "ยืดผมตรง"].includes(svc.name)) continue;
          rels.push({ barberId: b.id, serviceId: svc.id });
        }
      }
      if (rels.length) await db.insert(barberServices).values(rels);
    }
    seeded = true;
  } catch (e) {
    // ระหว่าง migrate ครั้งแรกอาจยังไม่มีตาราง — ไม่ให้ระบบล้ม
    console.error("[seed]", e);
  }
}

export async function getSettings() {
  await ensureSeed();
  const rows = await db.select().from(shopSettings).where(eq(shopSettings.id, 1)).limit(1);
  return (
    rows[0] || {
      id: 1,
      shopName: "Mane Studio เมน สตูดิโอ",
      phone: "02-123-4567",
      address: "",
      openTime: "09:00",
      closeTime: "20:00",
      slotIntervalMin: 30,
      maxBookingsPerDay: 40,
      advanceDays: 30,
      closedWeekdays: [] as number[],
      updatedAt: new Date(),
    }
  );
}
