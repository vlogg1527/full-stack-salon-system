import { db } from "@/db";
import { barbers, barberServices } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeed();
  const url = new URL(req.url);
  const onlyActive = url.searchParams.get("all") !== "1";
  const serviceId = url.searchParams.get("serviceId");
  const rows = await db.select().from(barbers).orderBy(asc(barbers.name));
  const rels = await db.select().from(barberServices);
  let list = rows.filter((b) => !onlyActive || b.isActive);
  if (serviceId) {
    const allowed = new Set(rels.filter((r) => r.serviceId === serviceId).map((r) => r.barberId));
    // ถ้ายังไม่ได้ผูกบริการกับช่างเลย ให้แสดงทุกช่าง
    if (allowed.size) list = list.filter((b) => allowed.has(b.id));
  }
  return Response.json({
    barbers: list.map((b) => ({
      ...b,
      serviceIds: rels.filter((r) => r.barberId === b.id).map((r) => r.serviceId),
    })),
  });
}

export async function POST(req: Request) {
  try { await requireAdmin(); } catch (e) { return authErrorResponse(e); }
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim();
  if (!name) return Response.json({ error: "กรุณากรอกชื่อช่าง" }, { status: 400 });
  const [row] = await db
    .insert(barbers)
    .values({
      name,
      nickname: String(b.nickname || ""),
      phone: String(b.phone || ""),
      specialty: String(b.specialty || ""),
      bio: String(b.bio || ""),
      color: String(b.color || "#0f766e"),
      isActive: b.isActive !== false,
    })
    .returning();
  const serviceIds: string[] = Array.isArray(b.serviceIds) ? b.serviceIds : [];
  if (serviceIds.length) {
    await db.insert(barberServices).values(serviceIds.map((serviceId) => ({ barberId: row.id, serviceId })));
  }
  return Response.json({ barber: row });
}
