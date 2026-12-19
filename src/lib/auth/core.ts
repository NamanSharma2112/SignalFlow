/**
 * Security primitives for accounts. Pure functions on node:crypto, so they
 * can be unit-tested without a database or Next.js.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/* ---------------------------- passwords ---------------------------- */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scryptAsync(password: string, salt: Buffer, keylen: number, opts: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, keylen, { ...opts, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** `scrypt$N$r$p$salt$hash`, salt and hash in base64url. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const { N, r, p, keylen } = SCRYPT;
  const key = await scryptAsync(password, salt, keylen, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined) {
  if (!stored) return false;
  const [algo, n, r, p, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await scryptAsync(password, Buffer.from(salt, "base64url"), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** A hash to compare against when the account doesn't exist, so timing doesn't reveal which emails are registered. */
export const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$" + "A".repeat(86);

/* ----------------------------- tokens ------------------------------ */

/** 256 random bits, URL-safe. Sent to the browser; only its hash is stored. */
export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("base64url");
export const newId = (prefix = "") => prefix + randomBytes(9).toString("base64url").replace(/[-_]/g, "x");

/** Public tracking ID for a site: `sf_` + 12 lowercase letters and digits. */
export function newSiteId() {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  return "sf_" + [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

/* --------------------------- encryption ---------------------------- */

/**
 * AES-256-GCM with a key derived from AUTH_SECRET, for third-party secrets we
 * must be able to use later (GA4 refresh tokens, service-account keys).
 */
function key(secret: string) {
  return createHash("sha256").update("signalflow:encrypt:v1:" + secret).digest();
}

export function encrypt(plain: string, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decrypt(sealed: string, secret: string) {
  const [v, iv, tag, data] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || data === undefined) throw new Error("Unreadable secret");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

/* --------------------------- validation ---------------------------- */

export function normaliseEmail(raw: unknown) {
  const email = String(raw ?? "").trim().toLowerCase();
  return /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(email) && email.length <= 254 ? email : null;
}

/** Why a password is too weak, or null when it's acceptable. */
export function passwordProblem(raw: unknown) {
  const pw = String(raw ?? "");
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 200) return "Use at most 200 characters.";
  if (/^(.)\1+$/.test(pw) || /^(password|1234567890|qwertyuiop)/i.test(pw)) return "That password is too easy to guess.";
  return null;
}

/** example.com from "https://www.Example.com/path" ; "" when blank; null when invalid. */
export function normaliseDomain(raw: unknown) {
  let d = String(raw ?? "").trim().toLowerCase();
  if (!d) return "";
  d = d.replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "").replace(/^www\./, "");
  return /^(localhost|([a-z0-9-]{1,63}\.)+[a-z]{2,63})$/.test(d) ? d : null;
}

/** Whether a browser Origin header belongs to a site's domain (or a subdomain of it). */
export function originMatches(origin: string | null, domain: string) {
  if (!domain) return true;
  if (!origin) return true; // server-side senders and sendBeacon without Origin
  try {
    const host = new URL(origin).hostname.toLowerCase().replace(/^www\./, "");
    return host === domain || host.endsWith("." + domain) || host === "localhost";
  } catch {
    return false;
  }
}

/**
 * CSRF check for cookie-authenticated writes: the Origin (or Referer) must be
 * this site. SameSite=Lax cookies already block most cross-site posts; this
 * closes the rest.
 */
export function sameOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const from = request.headers.get("origin") ?? request.headers.get("referer");
  if (!from) return false;
  try {
    return new URL(from).host === host;
  } catch {
    return false;
  }
}

export function clientIp(request: Request) {
  return (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
}

/* ----------------------------- cookies ----------------------------- */

export const SESSION_COOKIE = "sf_session";
export const SESSION_DAYS = 30;

export function cookieValue(request: Request, name: string) {
  const raw = request.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function setCookie(request: Request, name: string, value: string, maxAgeSeconds: number) {
  const secure = new URL(request.url).protocol === "https:" || process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}
