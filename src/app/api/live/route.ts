import { currentUser, signedOut } from "@/lib/auth/session";
import { getSite } from "@/lib/auth/store";
import { eventsForSite, storageKind } from "@/lib/event-store";
import { aggregate, HISTORY_DAYS } from "@/lib/live/aggregate";
import { isTemplateId, TEMPLATES } from "@/lib/templates";

const DAY = 86_400_000;

/**
 * Real dashboard data for one tracked site:
 * `?site=my-site&template=ecommerce&days=30&tz=-330`.
 * Same shape as the sample data, built from the tracker's events.
 */
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return signedOut();
  const q = new URL(request.url).searchParams;
  const site = (q.get("site") ?? "").slice(0, 80);
  if (!site) return Response.json({ error: "`site` is required" }, { status: 400 });
  if (!(await getSite(user.id, site))) return Response.json({ error: "No such site in your account." }, { status: 404 });
  const template = q.get("template");
  const t = TEMPLATES[isTemplateId(template) ? template : "ecommerce"];
  const days = [7, 30, 90].includes(Number(q.get("days"))) ? Number(q.get("days")) : 30;
  const tz = Number(q.get("tz"));
  const tzOffset = Number.isFinite(tz) && Math.abs(tz) <= 840 ? tz : 0;

  const now = Date.now();
  // One extra day so the oldest calendar day is complete in any time zone.
  const since = now - (HISTORY_DAYS + 1) * DAY;
  try {
    const { rows, truncated } = await eventsForSite(site, since);
    const data = aggregate(t, rows, { site, now, tzOffset, days, storage: storageKind(), truncated });
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read events";
    return Response.json({ error: message }, { status: 502 });
  }
}
