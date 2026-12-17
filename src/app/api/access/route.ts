import { ACCESS_COOKIE, accessMode, accessToken, canRead, checkKey } from "@/lib/access";

/** Whether reads are locked on this deployment, and whether this browser has unlocked them. */
export async function GET(request: Request) {
  return Response.json({ mode: accessMode(), unlocked: canRead(request) }, { headers: { "Cache-Control": "no-store" } });
}

// Slow down key guessing: 10 attempts a minute per IP (per server instance).
const attempts = new Map<string, { n: number; start: number }>();
function tooMany(ip: string, now = Date.now()) {
  if (attempts.size > 5_000) attempts.clear();
  const a = attempts.get(ip);
  if (!a || now - a.start > 60_000) {
    attempts.set(ip, { n: 1, start: now });
    return false;
  }
  return ++a.n > 10;
}

/** `{ key }` → sets an httpOnly cookie holding a hash of the key (30 days). */
export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (tooMany(ip)) return Response.json({ ok: false, error: "Too many attempts, try again in a minute." }, { status: 429 });
  if (accessMode() !== "key") return Response.json({ ok: false, error: "No access key is configured on this deployment." }, { status: 400 });

  let candidate = "";
  try {
    candidate = String(((await request.json()) as { key?: unknown }).key ?? "");
  } catch {
    // fall through to the wrong-key answer
  }
  if (!checkKey(candidate)) return Response.json({ ok: false, error: "That key doesn't match." }, { status: 401 });

  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return Response.json(
    { ok: true },
    { headers: { "Set-Cookie": `${ACCESS_COOKIE}=${accessToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${secure}` } },
  );
}

/** Lock this browser again. */
export async function DELETE() {
  return Response.json({ ok: true }, { headers: { "Set-Cookie": `${ACCESS_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` } });
}
