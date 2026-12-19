import { currentUser, signedOut } from "@/lib/auth/session";
import { fetchGa4Report } from "@/lib/ga4/client";
import { resolveGa4 } from "@/lib/ga4/connection";
import { GA4_DAYS, type Ga4Response } from "@/lib/ga4/types";

/**
 * The signed-in user's GA4 reports: `?days=7|30|90`.
 * `{ connected: false }` until they connect a property in their account.
 */
export async function GET(request: Request) {
  const asked = Number(new URL(request.url).searchParams.get("days"));
  const days = (GA4_DAYS as readonly number[]).includes(asked) ? asked : 30;
  const user = await currentUser(request);
  if (!user) return signedOut();

  const resolved = await resolveGa4(user);
  if (resolved.kind === "none" || !resolved.source)
    return Response.json({ connected: false, missing: resolved.kind === "user" ? ["property"] : ["connection"] } satisfies Ga4Response, {
      headers: { "Cache-Control": "no-store" },
    });

  try {
    const report = await fetchGa4Report(resolved.source, days);
    return Response.json({ connected: true, ...report } satisfies Ga4Response, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "GA4 request failed";
    return Response.json({ connected: true, error: message } satisfies Ga4Response, { status: 502 });
  }
}
