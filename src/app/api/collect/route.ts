import { normalise, storeEvent } from "@/lib/event-store";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/*
 * Per-IP rate limit: 120 events a minute. Kept in memory, so on serverless
 * hosting it limits each instance separately; it stops runaway loops and
 * casual flooding, not a determined attacker.
 */
const WINDOW_MS = 60_000;
const LIMIT = 120;
const hits = new Map<string, { n: number; start: number }>();

function rateLimited(ip: string, now = Date.now()) {
  if (hits.size > 10_000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.start > WINDOW_MS) {
    hits.set(ip, { n: 1, start: now });
    return false;
  }
  h.n++;
  return h.n > LIMIT;
}

/** Receives events from public/sf.js and the Measurement lab (sent as text/plain to skip preflight). */
export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (rateLimited(ip)) return new Response("Too many events", { status: 429, headers: { ...CORS, "Retry-After": "60" } });

  const text = await request.text();
  if (text.length > 16_000) return new Response("Payload too large", { status: 413, headers: CORS });

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return new Response("Invalid JSON", { status: 400, headers: CORS });
  }
  // Vercel sets this header; locally it's empty.
  const country = request.headers.get("x-vercel-ip-country") ?? "";
  const event = normalise(raw, country);
  if (!event) return new Response("Invalid event", { status: 422, headers: CORS });

  await storeEvent(event);
  return new Response(null, { status: 202, headers: CORS });
}
