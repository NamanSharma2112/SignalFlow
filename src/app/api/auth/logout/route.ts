import { clearSessionCookie, crossSite, sessionToken } from "@/lib/auth/session";
import { deleteSession } from "@/lib/auth/store";

export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const token = sessionToken(request);
  if (token) await deleteSession(token).catch(() => undefined);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie(request) } });
}
