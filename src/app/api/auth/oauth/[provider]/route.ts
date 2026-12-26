import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getProvider, buildAuthorizeUrl, createPkce, createState, OAUTH_TX_COOKIE } from "@/lib/oauth";
import { signToken, sanitizeNext, getBaseUrl, getCurrentUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";


/** เริ่มการเข้าสู่ระบบด้วยผู้ให้บริการภายนอก (redirect ไปหน้าอนุญาตของผู้ให้บริการ) */
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  await ensureSeed();
  const { provider: providerId } = await params;
  const url = new URL(req.url);
  const next = sanitizeNext(url.searchParams.get("next"), "/");
  const link = url.searchParams.get("link") === "1";

  const loginRedirect = (error: string) =>
    NextResponse.redirect(`${getBaseUrl(req)}/login?error=${encodeURIComponent(error)}&next=${encodeURIComponent(next)}`);

  const p = getProvider(providerId);
  if (!p) return loginRedirect("provider_not_found");
  if (!p.configured) return loginRedirect("provider_not_configured");

  if (link) {
    const me = await getCurrentUser();
    if (!me) return NextResponse.redirect(`${getBaseUrl(req)}/login?next=${encodeURIComponent("/account")}`);
  }

  const baseUrl = getBaseUrl(req);
  const { verifier, challenge } = createPkce();
  const nonce = createState();
  const state = createState();

  const tx = signToken(
    { provider: p.id, state, verifier: p.usePkce ? verifier : "", nonce, next, link },
    10 * 60 // ธุรกรรม OAuth มีอายุ 10 นาที
  );
  const jar = await cookies();
  jar.set(OAUTH_TX_COOKIE, tx, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: process.env.NODE_ENV === "production",
  });

  const authorizeUrl = buildAuthorizeUrl(p, baseUrl, {
    state,
    nonce,
    codeChallenge: p.usePkce ? challenge : undefined,
  });
  return NextResponse.redirect(authorizeUrl);
}
