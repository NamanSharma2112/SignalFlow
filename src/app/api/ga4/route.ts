import { canRead, denied } from "@/lib/access";
import { fetchGa4Report, ga4Config } from "@/lib/ga4/client";
import { GA4_DAYS, type Ga4Response } from "@/lib/ga4/types";

/**
 * GA4 reports for the dashboard: `?days=7|30|90`.
 * Answers `{ connected: false, missing }` until the GA4 variables are set.
 */
export async function GET(request: Request) {
  const asked = Number(new URL(request.url).searchParams.get("days"));
  const days = (GA4_DAYS as readonly number[]).includes(asked) ? asked : 30;

  const config = ga4Config();
  if ("missing" in config) return Response.json({ connected: false, missing: config.missing } satisfies Ga4Response);
  // A connected property is someone's private data: never serve it without read access.
  if (!canRead(request)) return denied();

  try {
    const report = await fetchGa4Report(config, days);
    return Response.json({ connected: true, ...report } satisfies Ga4Response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "GA4 request failed";
    return Response.json({ connected: true, error: message } satisfies Ga4Response, { status: 502 });
  }
}
