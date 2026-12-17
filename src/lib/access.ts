/**
 * Read access to private data (tracked events, live dashboards, GA4 reports).
 *
 * Collection (`/api/collect`) is always open: a tracker on a public page has to
 * be able to write. Reading is different. In production, reads are private by
 * default and need SIGNALFLOW_ACCESS_KEY, sent once to /api/access, which sets
 * an httpOnly cookie, or as `Authorization: Bearer <key>` from a script.
 *
 * - SIGNALFLOW_PUBLIC_READ=true opts a deployment into public reads (a demo
 *   whose data you are happy for anyone to see).
 * - In development (`next dev`) reads are open unless a key is set.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE = "sf_access";

const key = () => (process.env.SIGNALFLOW_ACCESS_KEY ?? "").trim();
const publicRead = () => process.env.SIGNALFLOW_PUBLIC_READ === "true";
const isProd = () => process.env.NODE_ENV === "production";

/** What the cookie holds: a hash of the key, so the key itself never sits in the browser. */
export const accessToken = (k = key()) => createHash("sha256").update(`signalflow-access:v1:${k}`).digest("hex");

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function cookieValue(request: Request, name: string) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return "";
}

export type AccessMode = "public" | "open-dev" | "key" | "unconfigured";

/** How this deployment guards reads. */
export function accessMode(): AccessMode {
  if (publicRead()) return "public";
  if (key()) return "key";
  return isProd() ? "unconfigured" : "open-dev";
}

export function checkKey(candidate: string) {
  const k = key();
  return !!k && safeEqual(accessToken(candidate.trim()), accessToken(k));
}

/** True when this request may read private data. */
export function canRead(request: Request) {
  const mode = accessMode();
  if (mode === "public" || mode === "open-dev") return true;
  if (mode === "unconfigured") return false;
  const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (bearer && checkKey(bearer)) return true;
  const cookie = cookieValue(request, ACCESS_COOKIE);
  return !!cookie && safeEqual(cookie, accessToken());
}

/** The 401 every private endpoint answers with. */
export function denied() {
  const mode = accessMode();
  return Response.json(
    {
      error: "locked",
      mode,
      message:
        mode === "unconfigured"
          ? "Private data is locked: set SIGNALFLOW_ACCESS_KEY on the server (or SIGNALFLOW_PUBLIC_READ=true for a public demo)."
          : "Private data is locked. Enter the access key at /access.",
    },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}
