import { db } from "@/db";
import { barbers, barberServices } from "@/db/schema";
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
  if (b.nickname !== undefined) patch.nickname = String(b.nickname || "");
  if (b.phone !== undefined) patch.phone = String(b.phone || "");
  if (b.specialty !== undefined) patch.specialty = String(b.specialty || "");
  if (b.bio !== undefined) patch.bio = String(b.bio || "");
  if (b.color !== undefined) patch.color = String(b.color || "#0f766e");
  if (b.isActive !== undefined) patch.isActive = !!b.isActive;
  if (patch.name !== undefined && !patch.name) return Response.json({ error: "กรุณากรอกชื่อช่าง" }, { status: 400 });

  const [row] = await db.update(barbers).set(patch).where(eq(barbers.id, id)).returning();
  if (!row) return Response.json({ error: "ไม่พบช่างท่านนี้" }, { status: 404 });

  if (Array.isArray(b.serviceIds)) {
    await db.delete(barberServices).where(eq(barberServices.barberId, id));
    if (b.serviceIds.length)
      await db.insert(barberServices).values(b.serviceIds.map((serviceId: string) => ({ barberId: id, serviceId })));
  }
  return Response.json({ barber: row });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const err = await guard(); if (err) return err;
  const { id } = await params;
  const { bookings } = await import("@/db/schema");
  const used = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.barberId, id)).limit(1);
  if (used.length) {
    await db.update(barbers).set({ isActive: false }).where(eq(barbers.id, id));
    return Response.json({ ok: true, soft: true });
  }
  await db.delete(barbers).where(eq(barbers.id, id));
  return Response.json({ ok: true });
}
