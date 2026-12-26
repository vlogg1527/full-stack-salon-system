import { db } from "@/db";
import { notifications } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const url = new URL(req.url);
  const limit = Math.min(50, Number(url.searchParams.get("limit") || 20));
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, me.id))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
  return Response.json({ notifications: rows, unread: rows.filter((r) => !r.isRead).length });
}

export async function PATCH(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (b.all) {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, me.id));
  } else if (b.id) {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, String(b.id)), eq(notifications.userId, me.id)));
  }
  return Response.json({ ok: true });
}
