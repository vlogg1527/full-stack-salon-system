import { db } from "@/db";
import { services, barberServices } from "@/db/schema";
import { asc } from "drizzle-orm";
import { requireAdmin, authErrorResponse } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeed();
  const url = new URL(req.url);
  const onlyActive = url.searchParams.get("all") !== "1";
  const rows = await db.select().from(services).orderBy(asc(services.sortOrder), asc(services.name));
  const rels = await db.select().from(barberServices);
  const withCount = rows
    .filter((s) => !onlyActive || s.isActive)
    .map((s) => ({ ...s, barberCount: rels.filter((r) => r.serviceId === s.id).length }));
  return Response.json({ services: withCount });
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (e) {
    return authErrorResponse(e);
  }
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim();
  const price = Number(b.price);
  const durationMin = Number(b.durationMin);
  if (!name) return Response.json({ error: "กรุณากรอกชื่อบริการ" }, { status: 400 });
  if (!Number.isFinite(price) || price < 0) return Response.json({ error: "ราคาต้องเป็นตัวเลข 0 ขึ้นไป" }, { status: 400 });
  if (!Number.isFinite(durationMin) || durationMin < 5) return Response.json({ error: "ระยะเวลาให้บริการต้องอย่างน้อย 5 นาที" }, { status: 400 });
  const [row] = await db
    .insert(services)
    .values({
      name,
      description: String(b.description || ""),
      category: String(b.category || "ทั่วไป"),
      price: Math.round(price),
      durationMin: Math.round(durationMin),
      color: String(b.color || "#b45309"),
      isActive: b.isActive !== false,
      sortOrder: Number(b.sortOrder || 0),
    })
    .returning();
  return Response.json({ service: row });
}
