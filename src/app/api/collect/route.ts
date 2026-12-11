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

/** Receives events from public/sf.js (sent as text/plain to skip preflight). */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 8_000) return new Response("Payload too large", { status: 413, headers: CORS });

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
