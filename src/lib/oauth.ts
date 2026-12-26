import crypto from "crypto";
import { db } from "@/db";
import { users, oauthAccounts } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { touchLogin } from "./auth";

// ============================================================
// OAuth / OIDC Engine — รองรับ Google, LINE, Facebook, Apple, GitHub
// และผู้ให้บริการอื่นแบบ Generic OIDC/OAuth2 ผ่าน ENV
// เปิดใช้งานแต่ละช่องทางเพียงตั้งค่า Client ID/Secret ใน Environment
// ============================================================

export const OAUTH_TX_COOKIE = "mane_oauth_tx";

export type ProviderId = "google" | "line" | "facebook" | "apple" | "github" | "custom";

export interface ProviderConfig {
  id: ProviderId;
  label: string;
  clientId: string;
  clientSecret: string;
  configured: boolean;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl?: string;
  jwksUrl?: string;
  issuer?: string[];
  scope: string;
  usePkce: boolean;
  // เฉพาะ Apple
  appleTeamId?: string;
  appleKeyId?: string;
  applePrivateKey?: string;
}

function envAny(names: string[]): string {
  for (const n of names) {
    const v = process.env[n];
    if (v && v.trim()) return v.trim();
  }
  return "";
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  google: "Google",
  line: "LINE",
  facebook: "Facebook",
  apple: "Apple",
  github: "GitHub",
  custom: process.env.CUSTOM_PROVIDER_LABEL || "ผู้ให้บริการอื่น (OIDC)",
};

export function getProvider(id: string): ProviderConfig | null {
  switch (id) {
    case "google": {
      const clientId = envAny(["GOOGLE_CLIENT_ID", "OAUTH_GOOGLE_CLIENT_ID"]);
      const clientSecret = envAny(["GOOGLE_CLIENT_SECRET", "OAUTH_GOOGLE_CLIENT_SECRET"]);
      return {
        id, label: "Google", clientId, clientSecret,
        configured: !!(clientId && clientSecret),
        authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenUrl: "https://oauth2.googleapis.com/token",
        userInfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
        jwksUrl: "https://www.googleapis.com/oauth2/v3/certs",
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        scope: "openid email profile",
        usePkce: true,
      };
    }
    case "line": {
      const clientId = envAny(["LINE_CLIENT_ID", "LINE_CHANNEL_ID", "OAUTH_LINE_CLIENT_ID"]);
      const clientSecret = envAny(["LINE_CLIENT_SECRET", "LINE_CHANNEL_SECRET", "OAUTH_LINE_CLIENT_SECRET"]);
      return {
        id, label: "LINE", clientId, clientSecret,
        configured: !!(clientId && clientSecret),
        authorizeUrl: "https://access.line.me/oauth2/v2.1/authorize",
        tokenUrl: "https://api.line.me/oauth2/v2.1/token",
        userInfoUrl: "https://api.line.me/v2/profile",
        jwksUrl: "https://api.line.me/oauth2/v2.1/certs",
        issuer: ["https://access.line.me"],
        scope: "profile openid email",
        usePkce: true,
      };
    }
    case "facebook": {
      const clientId = envAny(["FACEBOOK_APP_ID", "FACEBOOK_CLIENT_ID", "OAUTH_FACEBOOK_CLIENT_ID"]);
      const clientSecret = envAny(["FACEBOOK_APP_SECRET", "FACEBOOK_CLIENT_SECRET", "OAUTH_FACEBOOK_CLIENT_SECRET"]);
      return {
        id, label: "Facebook", clientId, clientSecret,
        configured: !!(clientId && clientSecret),
        authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth",
        tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
        userInfoUrl: "https://graph.facebook.com/v21.0/me?fields=id,name,email,picture.width(400).height(400)",
        scope: "email,public_profile",
        usePkce: true,
      };
    }
    case "apple": {
      const clientId = envAny(["APPLE_CLIENT_ID", "OAUTH_APPLE_CLIENT_ID"]); // Service ID
      const clientSecret = envAny(["APPLE_CLIENT_SECRET"]); // ถ้าไม่ใช้ private key ให้ตั้ง secret สำเร็จรูปแทน
      const appleTeamId = envAny(["APPLE_TEAM_ID"]);
      const appleKeyId = envAny(["APPLE_KEY_ID"]);
      const applePrivateKeyRaw = envAny(["APPLE_PRIVATE_KEY"]);
      const applePrivateKey = applePrivateKeyRaw ? applePrivateKeyRaw.replace(/\\n/g, "\n") : "";
      const configured = !!clientId && (!!clientSecret || !!(appleTeamId && appleKeyId && applePrivateKey));
      return {
        id, label: "Apple", clientId, clientSecret,
        configured: !!configured,
        authorizeUrl: "https://appleid.apple.com/auth/authorize",
        tokenUrl: "https://appleid.apple.com/auth/token",
        jwksUrl: "https://appleid.apple.com/auth/keys",
        issuer: ["https://appleid.apple.com"],
        scope: "name email",
        usePkce: true,
        appleTeamId, appleKeyId, applePrivateKey,
      };
    }
    case "github": {
      const clientId = envAny(["GITHUB_CLIENT_ID", "OAUTH_GITHUB_CLIENT_ID"]);
      const clientSecret = envAny(["GITHUB_CLIENT_SECRET", "OAUTH_GITHUB_CLIENT_SECRET"]);
      return {
        id, label: "GitHub", clientId, clientSecret,
        configured: !!(clientId && clientSecret),
        authorizeUrl: "https://github.com/login/oauth/authorize",
        tokenUrl: "https://github.com/login/oauth/access_token",
        userInfoUrl: "https://api.github.com/user",
        scope: "read:user user:email",
        usePkce: true,
      };
    }
    case "custom": {
      const clientId = envAny(["CUSTOM_CLIENT_ID", "CUSTOM_OAUTH_CLIENT_ID", "OAUTH_CUSTOM_CLIENT_ID"]);
      const clientSecret = envAny(["CUSTOM_CLIENT_SECRET", "CUSTOM_OAUTH_CLIENT_SECRET", "OAUTH_CUSTOM_CLIENT_SECRET"]);
      const authorizeUrl = envAny(["CUSTOM_AUTHORIZATION_URL", "CUSTOM_OAUTH_AUTHORIZE_URL"]);
      const tokenUrl = envAny(["CUSTOM_TOKEN_URL", "CUSTOM_OAUTH_TOKEN_URL"]);
      const userInfoUrl = envAny(["CUSTOM_USERINFO_URL", "CUSTOM_OAUTH_USERINFO_URL"]);
      const jwksUrl = envAny(["CUSTOM_JWKS_URL"]);
      const issuerRaw = envAny(["CUSTOM_ISSUER"]);
      return {
        id, label: PROVIDER_LABELS.custom, clientId, clientSecret,
        configured: !!(clientId && clientSecret && authorizeUrl && tokenUrl && (userInfoUrl || jwksUrl)),
        authorizeUrl, tokenUrl,
        userInfoUrl: userInfoUrl || undefined,
        jwksUrl: jwksUrl || undefined,
        issuer: issuerRaw ? [issuerRaw] : undefined,
        scope: envAny(["CUSTOM_SCOPES"]) || "openid profile email",
        usePkce: process.env.CUSTOM_DISABLE_PKCE !== "1",
        appleTeamId: undefined,
      };
    }
    default:
      return null;
  }
}

export const ALL_PROVIDER_IDS: ProviderId[] = ["google", "line", "facebook", "apple", "github", "custom"];

export function providerStatusList(baseUrl: string) {
  return ALL_PROVIDER_IDS.map((id) => {
    const p = getProvider(id)!;
    return {
      id,
      label: p.label,
      configured: p.configured,
      redirectUri: `${baseUrl}/api/auth/callback/${id}`,
    };
  });
}

// ---------- PKCE ----------
export function createPkce() {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function createState() {
  return crypto.randomBytes(24).toString("hex");
}

// ---------- Apple client_secret (ES256 JWT) ----------
export function appleClientSecret(p: ProviderConfig): string {
  if (p.clientSecret) return p.clientSecret;
  const b64 = (o: any) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const header = b64({ alg: "ES256", kid: p.appleKeyId, typ: "JWT" });
  const now = Math.floor(Date.now() / 1000);
  const payload = b64({
    iss: p.appleTeamId,
    iat: now,
    exp: now + 600, // Apple อนุญาตสูงสุด 6 เดือน เราใช้สั้น ๆ เพื่อความปลอดภัย (สร้างใหม่ทุกครั้ง)
    aud: "https://appleid.apple.com",
    sub: p.clientId,
  });
  const data = `${header}.${payload}`;
  const key = crypto.createPrivateKey(p.applePrivateKey!);
  const sig = crypto.sign("SHA256", Buffer.from(data), { key, dsaEncoding: "ieee-p1363" });
  return `${data}.${sig.toString("base64url")}`;
}

export function redirectUriFor(baseUrl: string, providerId: string) {
  return `${baseUrl}/api/auth/callback/${providerId}`;
}

export function buildAuthorizeUrl(p: ProviderConfig, baseUrl: string, opts: { state: string; nonce: string; codeChallenge?: string }) {
  const params = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: redirectUriFor(baseUrl, p.id),
    response_type: "code",
    scope: p.scope,
    state: opts.state,
  });
  if (["google", "line", "apple", "custom"].includes(p.id)) params.set("nonce", opts.nonce);
  if (p.id === "apple") params.set("response_mode", "form_post");
  if (opts.codeChallenge && p.usePkce) {
    params.set("code_challenge", opts.codeChallenge);
    params.set("code_challenge_method", "S256");
  }
  return `${p.authorizeUrl}?${params.toString()}`;
}

// ---------- Token exchange ----------
export interface TokenResponse { access_token: string; id_token?: string; refresh_token?: string; expires_in?: number }

export async function exchangeCode(p: ProviderConfig, code: string, baseUrl: string, codeVerifier?: string): Promise<TokenResponse> {
  const redirectUri = redirectUriFor(baseUrl, p.id);

  if (p.id === "facebook") {
    const url = `${p.tokenUrl}?${new URLSearchParams({
      client_id: p.clientId, client_secret: p.clientSecret, redirect_uri: redirectUri, code,
    }).toString()}`;
    const res = await fetch(url);
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) throw new Error(data?.error?.message || "ไม่สามารถขอรหัสผ่าน Facebook ได้");
    return data;
  }

  const form = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: p.clientId,
  });
  if (p.id === "apple") form.set("client_secret", appleClientSecret(p));
  else if (p.id === "custom" && process.env.CUSTOM_TOKEN_AUTH === "basic") {
    // ส่ง secret ทาง Basic Auth ด้านล่าง
  } else form.set("client_secret", p.clientSecret);
  if (codeVerifier && p.usePkce) form.set("code_verifier", codeVerifier);

  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
  if (p.id === "github") headers["Accept"] = "application/json";
  if (p.id === "custom" && process.env.CUSTOM_TOKEN_AUTH === "basic") {
    const basic = Buffer.from(`${p.clientId}:${p.clientSecret}`).toString("base64");
    headers["Authorization"] = `Basic ${basic}`;
    form.delete("client_secret");
  }

  const res = await fetch(p.tokenUrl, { method: "POST", headers, body: form.toString() });
  const text = await res.text();
  let data: any = {};
  try { data = JSON.parse(text); } catch { data = Object.fromEntries(new URLSearchParams(text)); }
  if (!res.ok || !data.access_token) {
    console.error(`[oauth:${p.id}] token exchange failed`, res.status, text.slice(0, 400));
    throw new Error(`ไม่สามารถขอข้อมูลการเข้าสู่ระบบจาก ${p.label} ได้`);
  }
  return data;
}

// ---------- ID Token verification (JWKS, RS256) ----------
const jwksCache = new Map<string, { keys: any[]; at: number }>();

async function fetchJwks(jwksUrl: string) {
  const hit = jwksCache.get(jwksUrl);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.keys;
  const res = await fetch(jwksUrl);
  if (!res.ok) throw new Error("โหลดกุญแจยืนยันตัวตนของผู้ให้บริการไม่สำเร็จ");
  const data: any = await res.json();
  const keys = data.keys || [];
  jwksCache.set(jwksUrl, { keys, at: Date.now() });
  return keys;
}

function decodeJwtPart(part: string) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}

export async function verifyIdToken(
  idToken: string,
  p: ProviderConfig,
  opts: { expectedNonce?: string } = {}
): Promise<Record<string, any>> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("ID Token รูปแบบไม่ถูกต้อง");
  const header = decodeJwtPart(parts[0]);
  const claims = decodeJwtPart(parts[1]);
  if (!p.jwksUrl) throw new Error("ผู้ให้บริการนี้ไม่มี JWKS สำหรับตรวจ ID Token");
  const keys = await fetchJwks(p.jwksUrl);
  const jwk = keys.find((k: any) => k.kid === header.kid) || keys[0];
  if (!jwk) throw new Error("ไม่พบกุญแจยืนยันตัวตนที่ตรงกับ ID Token");
  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" } as any);
  const signature = Buffer.from(parts[2], "base64url");
  const ok = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${parts[0]}.${parts[1]}`),
    { key: publicKey, padding: crypto.constants.RSA_PKCS1_PADDING },
    signature
  );
  if (!ok) throw new Error("ลายเซ็น ID Token ไม่ถูกต้อง");
  const now = Math.floor(Date.now() / 1000);
  if (claims.exp && claims.exp < now) throw new Error("ID Token หมดอายุแล้ว");
  if (p.issuer && claims.iss && !p.issuer.includes(claims.iss)) throw new Error("ผู้ออก ID Token ไม่ถูกต้อง");
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (p.clientId && !aud.includes(p.clientId)) throw new Error("ID Token ไม่ได้ออกให้แอปนี้");
  if (opts.expectedNonce && claims.nonce && claims.nonce !== opts.expectedNonce)
    throw new Error("ค่า nonce ไม่ตรงกัน");
  return claims;
}

// ---------- Profile ----------
export interface OAuthProfile {
  providerUserId: string;
  name: string;
  email: string | null;
  emailVerified: boolean;
  avatarUrl: string;
  phone: string;
}

async function fetchJson(url: string, accessToken: string, extraHeaders: Record<string, string> = {}) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json", ...extraHeaders },
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`โหลดข้อมูลผู้ใช้ไม่สำเร็จ (${res.status})`);
  return data;
}

const truthy = (v: any) => v === true || v === "true" || v === 1;

export async function fetchProfile(
  p: ProviderConfig,
  tokens: TokenResponse,
  opts: { nonce?: string; appleUserName?: string } = {}
): Promise<OAuthProfile> {
  switch (p.id) {
    case "google": {
      if (tokens.id_token) {
        const c = await verifyIdToken(tokens.id_token, p, { expectedNonce: opts.nonce });
        return {
          providerUserId: String(c.sub),
          name: c.name || c.email?.split("@")[0] || "ผู้ใช้ Google",
          email: c.email || null,
          emailVerified: truthy(c.email_verified),
          avatarUrl: c.picture || "",
          phone: "",
        };
      }
      const u = await fetchJson(p.userInfoUrl!, tokens.access_token);
      return { providerUserId: String(u.sub), name: u.name || "ผู้ใช้ Google", email: u.email || null, emailVerified: truthy(u.email_verified), avatarUrl: u.picture || "", phone: "" };
    }
    case "apple": {
      if (!tokens.id_token) throw new Error("Apple ไม่ส่ง ID Token กลับมา");
      const c = await verifyIdToken(tokens.id_token, p, { expectedNonce: opts.nonce });
      // Apple ไม่ส่งชื่อ/อีเมลซ้ำในครั้งต่อ ๆ ไป ชื่อมาจาก form_post ครั้งแรก (ถ้ามี)
      return {
        providerUserId: String(c.sub),
        name: opts.appleUserName || c.email?.split("@")[0] || "ผู้ใช้ Apple",
        email: c.email || null,
        emailVerified: truthy(c.email_verified) || !!c.email,
        avatarUrl: "",
        phone: "",
      };
    }
    case "line": {
      const prof = await fetchJson(p.userInfoUrl!, tokens.access_token);
      let email: string | null = null;
      if (tokens.id_token) {
        try {
          const c = await verifyIdToken(tokens.id_token, p, { expectedNonce: opts.nonce });
          if (c.email) email = String(c.email);
        } catch (e) {
          console.warn("[oauth:line] id_token verify skipped:", (e as Error).message);
        }
      }
      return {
        providerUserId: String(prof.userId),
        name: prof.displayName || "ผู้ใช้ LINE",
        email,
        emailVerified: !!email,
        avatarUrl: prof.pictureUrl || "",
        phone: "",
      };
    }
    case "facebook": {
      const u = await fetchJson(p.userInfoUrl!, tokens.access_token);
      return {
        providerUserId: String(u.id),
        name: u.name || "ผู้ใช้ Facebook",
        email: u.email || null,
        // Facebook จะส่งอีเมลเมื่อผู้ใช้ยืนยันกับ Facebook แล้วเท่านั้น
        emailVerified: !!u.email,
        avatarUrl: u.picture?.data?.url || "",
        phone: "",
      };
    }
    case "github": {
      const u = await fetchJson(p.userInfoUrl!, tokens.access_token, { "User-Agent": "mane-studio" });
      let email = u.email || null;
      let emailVerified = false;
      try {
        const emails = await fetchJson("https://api.github.com/user/emails", tokens.access_token, { "User-Agent": "mane-studio" });
        const primary = (Array.isArray(emails) ? emails : []).find((e: any) => e.primary && e.verified) || (Array.isArray(emails) ? emails.find((e: any) => e.verified) : null);
        if (primary) { email = primary.email; emailVerified = true; }
      } catch {}
      return {
        providerUserId: String(u.id),
        name: u.name || u.login || "ผู้ใช้ GitHub",
        email,
        emailVerified,
        avatarUrl: u.avatar_url || "",
        phone: "",
      };
    }
    case "custom": {
      let claims: any = null;
      if (tokens.id_token && p.jwksUrl) {
        claims = await verifyIdToken(tokens.id_token, p, { expectedNonce: opts.nonce });
      } else if (p.userInfoUrl) {
        claims = await fetchJson(p.userInfoUrl, tokens.access_token);
      } else if (tokens.id_token) {
        // ไม่มี JWKS ให้ตรวจลายเซ็น — อ่าน claims อย่างเดียว (ใช้เฉพาะผู้ให้บริการภายในที่ไว้ใจได้)
        claims = decodeJwtPart(tokens.id_token.split(".")[1]);
      }
      if (!claims) throw new Error("โหลดข้อมูลผู้ใช้จากผู้ให้บริการอื่นไม่สำเร็จ");
      return {
        providerUserId: String(claims.sub || claims.id || claims.user_id),
        name: claims.name || claims.display_name || claims.preferred_username || claims.email?.split("@")[0] || "ผู้ใช้",
        email: claims.email || null,
        emailVerified: claims.email_verified !== undefined ? truthy(claims.email_verified) : false,
        avatarUrl: claims.picture || claims.avatar_url || claims.avatarUrl || "",
        phone: claims.phone_number || claims.phone || "",
      };
    }
    default:
      throw new Error("ผู้ให้บริการไม่รองรับ");
  }
}

// ---------- Find / link / create user ----------
export interface OAuthAccountRef { provider: string; providerUserId: string; email: string }

export async function findUserByOauth(provider: string, providerUserId: string) {
  const rows = await db
    .select({ account: oauthAccounts, user: users })
    .from(oauthAccounts)
    .innerJoin(users, eq(oauthAccounts.userId, users.id))
    .where(and(eq(oauthAccounts.provider, provider), eq(oauthAccounts.providerUserId, providerUserId)))
    .limit(1);
  return rows[0] || null;
}

export async function linkOauthToUser(userId: string, provider: string, providerUserId: string, email: string | null) {
  await db.insert(oauthAccounts).values({ userId, provider, providerUserId, email: email || "" });
}

/**
 * หาบัญชีจากช่องทางนี้ → หรือผูกกับบัญชีเดิมที่มีอีเมลยืนยันตรงกัน → หรือสร้างบัญชีลูกค้าใหม่
 * ไม่เคยเลื่อนสิทธิ์เป็น admin จาก OAuth โดยอัตโนมัติ
 */
export async function findOrCreateOAuthUser(
  provider: ProviderId,
  profile: OAuthProfile
): Promise<{ user: typeof users.$inferSelect; isNew: boolean }> {
  const existing = await findUserByOauth(provider, profile.providerUserId);
  if (existing) {
    if (!existing.user.isActive) throw new Error("SUSPENDED");
    await touchLogin(existing.user.id);
    // เติม avatar/อีเมลที่ยังว่างจากข้อมูลล่าสุด
    const patch: any = {};
    if (!existing.user.avatarUrl && profile.avatarUrl) patch.avatarUrl = profile.avatarUrl;
    if (!existing.user.email && profile.email) { patch.email = profile.email; patch.emailVerified = profile.emailVerified; }
    if (Object.keys(patch).length) {
      await db.update(users).set(patch).where(eq(users.id, existing.user.id)).catch(() => {});
      Object.assign(existing.user, patch);
    }
    return { user: existing.user, isNew: false };
  }

  // ผูกกับบัญชีเดิมเฉพาะเมื่ออีเมลจากผู้ให้บริการ "ยืนยันแล้ว" เท่านั้น (กันยึดบัญชี)
  if (profile.email && profile.emailVerified) {
    const byEmail = await db.select().from(users).where(eq(users.email, profile.email.toLowerCase())).limit(1);
    const found = byEmail[0];
    if (found) {
      if (!found.isActive) throw new Error("SUSPENDED");
      try {
        await linkOauthToUser(found.id, provider, profile.providerUserId, profile.email);
      } catch {
        // ถ้าเพิ่งถูกผูกไปแล้วจากคำขอพร้อมกัน ให้ใช้บัญชีนั้น
        const raced = await findUserByOauth(provider, profile.providerUserId);
        if (raced) return { user: raced.user, isNew: false };
        throw new Error("บัญชีผู้ให้บริการนี้ถูกผูกกับผู้ใช้อื่นแล้ว");
      }
      await touchLogin(found.id);
      return { user: found, isNew: false };
    }
  }

  // สร้างบัญชีใหม่
  const name = (profile.name || "").trim() || (profile.email ? profile.email.split("@")[0] : "ผู้ใช้ใหม่");
  try {
    const [created] = await db
      .insert(users)
      .values({
        name,
        email: profile.email ? profile.email.toLowerCase() : null,
        phone: profile.phone || "",
        passwordHash: null,
        role: "customer",
        isActive: true,
        avatarUrl: profile.avatarUrl || "",
        emailVerified: !!profile.emailVerified,
        authProvider: provider,
      })
      .returning();
    await linkOauthToUser(created.id, provider, profile.providerUserId, profile.email);
    await touchLogin(created.id);
    return { user: created, isNew: true };
  } catch (e: any) {
    // ชน unique (อีเมลซ้ำจากสมัครปกติพร้อมกัน / เพิ่งสร้างไปแล้ว) — ค้นซ้ำอีกครั้ง
    const raced = await findUserByOauth(provider, profile.providerUserId);
    if (raced) return { user: raced.user, isNew: false };
    throw e;
  }
}

export function labelForProvider(id: string): string {
  return PROVIDER_LABELS[id as ProviderId] || id;
}
