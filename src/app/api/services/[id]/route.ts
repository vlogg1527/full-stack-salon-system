import { db } from "@/db";
import { services } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function guard() {
  try { await requireAdmin(); return null; } catch (e) { return authErrorResponse(e); }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const err = await guard(); if (err) return err;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const patch: any = {};
  if (b.name !== undefined) patch.name = String(b.name).trim();
  if (b.description !== undefined) patch.description = String(b.description || "");
  if (b.category !== undefined) patch.category = String(b.category || "ทั่วไป");
  if (b.price !== undefined) patch.price = Math.max(0, Math.round(Number(b.price) || 0));
  if (b.durationMin !== undefined) patch.durationMin = Math.max(5, Math.round(Number(b.durationMin) || 5));
  if (b.color !== undefined) patch.color = String(b.color || "#b45309");
  if (b.isActive !== undefined) patch.isActive = !!b.isActive;
  if (b.sortOrder !== undefined) patch.sortOrder = Number(b.sortOrder || 0);
  if (patch.name !== undefined && !patch.name) return Response.json({ error: "กรุณากรอกชื่อบริการ" }, { status: 400 });
  const [row] = await db.update(services).set(patch).where(eq(services.id, id)).returning();
  if (!row) return Response.json({ error: "ไม่พบบริการนี้" }, { status: 404 });
  return Response.json({ service: row });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const err = await guard(); if (err) return err;
  const { id } = await params;
  // ลบแบบปิดใช้งานก่อนเสมอ เพื่อไม่ให้ประวัติคิวเสียหาย (soft delete เว้นแต่ยังไม่มีคิวผูกอยู่)
  const { bookings } = await import("@/db/schema");
  const used = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.serviceId, id)).limit(1);
  if (used.length) {
    await db.update(services).set({ isActive: false }).where(eq(services.id, id));
    return Response.json({ ok: true, soft: true });
  }
  await db.delete(services).where(eq(services.id, id));
  return Response.json({ ok: true });
}
