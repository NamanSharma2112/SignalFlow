import "server-only";
import { hasDb } from "../db.ts";
import { cookieValue, sameOrigin, SESSION_COOKIE, SESSION_DAYS, setCookie } from "./core.ts";
import { AuthUnavailable, createSession, type User, userForSession } from "./store.ts";

/** What this deployment can do, for the sign-in pages and /api/health. */
export function authConfig() {
  return {
    accounts: hasDb(),
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    email: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    encryption: !!authSecret(),
  };
}

/** Key for encrypting stored third-party secrets. Required in production. */
export function authSecret() {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  return process.env.NODE_ENV === "production" ? null : "dev-only-secret-not-for-production-use";
}

/** The deployment owner may claim legacy site IDs and falls back to the env GA4 property. */
export function isOwner(user: User) {
  const owner = (process.env.SIGNALFLOW_OWNER_EMAIL ?? "").trim().toLowerCase();
  return !!owner && user.email === owner;
}

export async function currentUser(request: Request): Promise<User | null> {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token || token.length > 100) return null;
  try {
    return await userForSession(token);
  } catch (e) {
    if (e instanceof AuthUnavailable) return null;
    throw e;
  }
}

export const sessionToken = (request: Request) => cookieValue(request, SESSION_COOKIE);

export function signedOut() {
  return Response.json({ error: "signed-out", message: "Sign in to see this." }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

/** Rejects cross-site writes; returns a Response to send back, or null to continue. */
export function crossSite(request: Request) {
  return sameOrigin(request) ? null : Response.json({ error: "Cross-site request refused" }, { status: 403 });
}

export function unavailable() {
  return Response.json({ error: "Accounts are not available: this deployment has no database configured." }, { status: 503 });
}

/** Starts a session and returns the Set-Cookie header for it. */
export async function startSession(request: Request, userId: string) {
  const token = await createSession(userId);
  return setCookie(request, SESSION_COOKIE, token, SESSION_DAYS * 86_400);
}

export const clearSessionCookie = (request: Request) => setCookie(request, SESSION_COOKIE, "", 0);

/** Public shape of a user. */
export const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, hasPassword: u.hasPassword, google: u.google, createdAt: u.createdAt });

export async function readJson(request: Request, maxBytes = 20_000): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
