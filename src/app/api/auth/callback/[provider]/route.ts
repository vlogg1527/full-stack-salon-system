import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getProvider, exchangeCode, fetchProfile, findOrCreateOAuthUser, findUserByOauth, linkOauthToUser, OAUTH_TX_COOKIE, type ProviderId } from "@/lib/oauth";
import { verifyToken, sanitizeNext, getBaseUrl, getCurrentUser, setAuthCookie } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

function fail(req: Request, code: string, next = "/") {
  return NextResponse.redirect(
    `${getBaseUrl(req)}/login?error=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`
  );
}

async function handle(req: Request, providerId: string, code: string | null, state: string | null, appleUserName?: string) {
  await ensureSeed();
  const p = getProvider(providerId);
  if (!p || !p.configured) return fail(req, "provider_not_configured");
  if (!code) return fail(req, "oauth_cancelled");

  const jar = await cookies();
  const txToken = jar.get(OAUTH_TX_COOKIE)?.value;
  const tx = txToken ? verifyToken(txToken) : null;
  if (!tx || tx.provider !== p.id || !tx.state || tx.state !== state) return fail(req, "oauth_state");

  const next: string = sanitizeNext(tx.next, tx.link ? "/account" : "/");

  try {
    const baseUrl = getBaseUrl(req);
    const tokens = await exchangeCode(p, code, baseUrl, tx.verifier || undefined);
    const profile = await fetchProfile(p, tokens, { nonce: tx.nonce, appleUserName });

    jar.delete(OAUTH_TX_COOKIE);

    if (tx.link) {
      const me = await getCurrentUser();
      if (!me) return fail(req, "link_need_login", "/account");
      const existing = await findUserByOauth(p.id, profile.providerUserId);
      if (existing && existing.user.id !== me.id) return fail(req, "account_linked_other", "/account");
      if (!existing) {
        try {
          await linkOauthToUser(me.id, p.id, profile.providerUserId, profile.email);
        } catch {
          const raced = await findUserByOauth(p.id, profile.providerUserId);
          if (!raced || raced.user.id !== me.id) return fail(req, "account_linked_other", "/account");
        }
      }
      return NextResponse.redirect(`${baseUrl}/account?linked=${encodeURIComponent(p.id)}`);
    }

    const { user } = await findOrCreateOAuthUser(p.id as ProviderId, profile);
    await setAuthCookie({ id: user.id, email: user.email, role: user.role, name: user.name });
    const dest = next !== "/" ? next : user.role === "admin" ? "/admin" : "/";
    return NextResponse.redirect(`${baseUrl}${dest}`);
  } catch (e: any) {
    console.error(`[oauth callback:${p.id}]`, e?.message || e);
    if (e?.message === "SUSPENDED") return fail(req, "account_suspended", next);
    return fail(req, "oauth_failed", next);
  }
}

/** GET callback (Google/LINE/Facebook/GitHub/Custom) */
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const url = new URL(req.url);
  if (url.searchParams.get("error")) return fail(req, "oauth_cancelled");
  return handle(req, provider, url.searchParams.get("code"), url.searchParams.get("state"));
}

/** POST callback (Apple ใช้ form_post) — body มี code, state และ user (เฉพาะครั้งแรก) */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const form = await req.formData().catch(() => null);
  const code = form?.get("code")?.toString() || null;
  const state = form?.get("state")?.toString() || null;
  if (form?.get("error")) return fail(req, "oauth_cancelled");
  let appleUserName: string | undefined;
  const userRaw = form?.get("user")?.toString();
  if (userRaw) {
    try {
      const u = JSON.parse(userRaw);
      const full = [u?.name?.firstName, u?.name?.lastName].filter(Boolean).join(" ").trim();
      if (full) appleUserName = full;
    } catch {}
  }
  return handle(req, provider, code, state, appleUserName);
}
