import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { siteUrl } from "../site-url";

/**
 * Google OAuth 2.0 (authorization code + PKCE), for "Continue with Google" and
 * for connecting a user's own GA4 property with read-only access.
 *
 * Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET. The OAuth client's authorised
 * redirect URI must be <site>/api/auth/google/callback.
 */
export const GA4_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
export const OAUTH_COOKIE = "sf_oauth";

export type Intent = "login" | "ga4";

export function redirectUri(request: Request) {
  const origin = process.env.NODE_ENV === "production" ? siteUrl() : new URL(request.url).origin;
  return `${origin}/api/auth/google/callback`;
}

export function startAuth(request: Request, intent: Intent, loginHint?: string) {
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(request),
    response_type: "code",
    scope: intent === "ga4" ? `openid email ${GA4_SCOPE}` : "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    ...(intent === "ga4" ? { access_type: "offline", prompt: "consent", include_granted_scopes: "true" } : { prompt: "select_account" }),
    ...(loginHint ? { login_hint: loginHint } : {}),
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, cookie: JSON.stringify({ state, verifier, intent }) };
}

export interface GoogleTokens {
  accessToken: string;
  refreshToken?: string;
  scope: string;
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export async function exchangeCode(request: Request, code: string, verifier: string): Promise<GoogleTokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      code_verifier: verifier,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(request),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  const body = (await res.json()) as { access_token?: string; refresh_token?: string; id_token?: string; scope?: string; error_description?: string; error?: string };
  if (!res.ok || !body.access_token || !body.id_token) throw new Error(body.error_description ?? body.error ?? "Google sign-in failed");
  // The ID token came straight from Google's token endpoint over TLS, so its claims can be read without re-verifying the signature.
  const claims = JSON.parse(Buffer.from(body.id_token.split(".")[1], "base64url").toString("utf8")) as {
    aud?: string; iss?: string; sub?: string; email?: string; email_verified?: boolean; name?: string; exp?: number;
  };
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID || !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss ?? ""))
    throw new Error("Google returned a token for another app");
  if (!claims.sub || !claims.email || (claims.exp ?? 0) * 1000 < Date.now()) throw new Error("Google returned an incomplete token");
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    scope: body.scope ?? "",
    sub: claims.sub,
    email: claims.email.toLowerCase(),
    emailVerified: claims.email_verified === true,
    name: claims.name ?? "",
  };
}

const tokens = globalThis as unknown as { __sfUserTokens?: Map<string, { token: string; expires: number }> };

/** A fresh access token from a stored refresh token (cached until shortly before expiry). */
export async function accessTokenFromRefresh(refreshToken: string) {
  const cache = (tokens.__sfUserTokens ??= new Map());
  const key = createHash("sha256").update(refreshToken).digest("base64url");
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now() + 60_000) return hit.token;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!res.ok || !body.access_token) {
    throw new Error(
      body.error === "invalid_grant"
        ? "Google access was revoked or expired. Reconnect Google Analytics in your account."
        : `Google sign-in failed: ${body.error_description ?? body.error ?? res.status}`,
    );
  }
  if (cache.size > 1_000) cache.clear();
  cache.set(key, { token: body.access_token, expires: Date.now() + (body.expires_in ?? 3600) * 1000 });
  return body.access_token;
}

export interface Ga4Property {
  id: string;
  name: string;
  account: string;
}

/** GA4 properties the token can read, via the Analytics Admin API. */
export async function listProperties(accessToken: string): Promise<Ga4Property[]> {
  const out: Ga4Property[] = [];
  let pageToken = "";
  for (let page = 0; page < 10; page++) {
    const url = `https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
    const body = (await res.json()) as {
      accountSummaries?: { displayName?: string; propertySummaries?: { property?: string; displayName?: string }[] }[];
      nextPageToken?: string;
      error?: { message?: string };
    };
    if (!res.ok) throw new Error(body.error?.message ?? `Couldn't list GA4 properties (${res.status})`);
    for (const a of body.accountSummaries ?? [])
      for (const p of a.propertySummaries ?? [])
        if (p.property) out.push({ id: p.property.replace(/^properties\//, ""), name: p.displayName ?? p.property, account: a.displayName ?? "" });
    if (!body.nextPageToken) break;
    pageToken = body.nextPageToken;
  }
  return out;
}

/** Only same-site relative paths, to avoid open redirects. */
export function safeNext(next: string | null | undefined, fallback = "/overview") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next.slice(0, 200) : fallback;
}
