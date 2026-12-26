import { db } from "@/db";
import { users, bookings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { normalizeThaiPhone } from "@/lib/otp";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/customers/[id] { name?, phone?, isActive? }
 * แอดมินแก้ไขข้อมูลลูกค้า / ระงับหรือยกเลิกการระงับบัญชี
 * (บัญชีแอดมินอื่นแก้ไขกันเองไม่ได้ และห้ามระงับบัญชีตัวเอง)
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireAdmin();
    const { id } = await params;
    const b = await req.json().catch(() => ({}));

    const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
    const target = rows[0];
    if (!target) return Response.json({ error: "ไม่พบลูกค้าท่านนี้" }, { status: 404 });
    if (target.role === "admin" && target.id !== me.id)
      return Response.json({ error: "แก้ไขบัญชีแอดมินท่านอื่นไม่ได้" }, { status: 403 });

    const patch: any = { updatedAt: new Date() };
    if (b.name !== undefined) {
      const name = String(b.name).trim();
      if (!name) return Response.json({ error: "ชื่อต้องไม่ว่าง" }, { status: 400 });
      patch.name = name.slice(0, 100);
    }
    if (b.phone !== undefined) {
      const raw = String(b.phone).trim();
      if (raw) {
        const normalized = normalizeThaiPhone(raw);
        if (!normalized) return Response.json({ error: "เบอร์โทรศัพท์ไม่ถูกต้อง (กรอกเบอร์มือถือ 10 หลัก)" }, { status: 400 });
        patch.phone = normalized;
      } else {
        patch.phone = "";
      }
    }
    if (b.isActive !== undefined) {
      if (target.id === me.id) return Response.json({ error: "ไม่สามารถระงับบัญชีของตัวเองได้" }, { status: 400 });
      patch.isActive = !!b.isActive;
    }

    const [row] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
    return Response.json({
      customer: {
        id: row.id, name: row.name, email: row.email, phone: row.phone,
        isActive: row.isActive, role: row.role, authProvider: row.authProvider,
      },
    });
  } catch (e) {
    return authErrorResponse(e);
  }
}

/** DELETE: ลบข้อมูลลูกค้าแบบ soft (คงประวัติคิวไว้) — ลบถาวรเฉพาะเมื่อไม่มีประวัติคิวเลย */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireAdmin();
    const { id } = await params;
    const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
    const target = rows[0];
    if (!target) return Response.json({ error: "ไม่พบลูกค้าท่านนี้" }, { status: 404 });
    if (target.role === "admin") return Response.json({ error: "ลบบัญชีแอดมินไม่ได้" }, { status: 400 });
    if (target.id === me.id) return Response.json({ error: "ลบบัญชีของตัวเองไม่ได้" }, { status: 400 });

    const used = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.userId, id)).limit(1);
    if (used.length) {
      await db.update(users).set({ isActive: false, updatedAt: new Date() }).where(eq(users.id, id));
      return Response.json({ ok: true, soft: true });
    }
    await db.delete(users).where(eq(users.id, id));
    return Response.json({ ok: true, soft: false });
  } catch (e) {
    return authErrorResponse(e);
  }
}
