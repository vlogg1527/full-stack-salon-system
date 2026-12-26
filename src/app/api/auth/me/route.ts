import { db } from "@/db";
import { oauthAccounts } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { labelForProvider } from "@/lib/oauth";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const u = await getCurrentUser();
  if (!u) return Response.json({ user: null });
  const accounts = await db
    .select()
    .from(oauthAccounts)
    .where(eq(oauthAccounts.userId, u.id))
    .orderBy(asc(oauthAccounts.provider));
  return Response.json({
    user: {
      ...publicUser(u),
      linkedProviders: accounts.map((a) => ({
        provider: a.provider,
        label: labelForProvider(a.provider),
        email: a.email || "",
        createdAt: a.createdAt,
      })),
    },
  });
}
