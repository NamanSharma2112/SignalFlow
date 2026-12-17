import { canRead, denied } from "@/lib/access";
import { eventSummary, recentEvents, storageKind } from "@/lib/event-store";

/** The Measurement lab's demo store: readable without a key, but only one browser's own events. */
const LAB_SITE = "signalflow-lab";

/**
 * Recent tracked events. `?since=<ms>` returns only newer ones, `?site=` one site.
 * Private unless the request has read access; the lab's own events are the exception.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const since = Number(url.searchParams.get("since") ?? 0) || 0;
  const site = url.searchParams.get("site") ?? undefined;
  const visitor = url.searchParams.get("visitor") ?? undefined;
  const headers = { "Cache-Control": "no-store" };

  if (!canRead(request)) {
    if (site !== LAB_SITE || !visitor) return denied();
    const summary = { total: 0, sessions: 0, visitors: 0, byName: [], storage: storageKind() };
    return Response.json({ events: await recentEvents(since, site, visitor), summary, now: Date.now() }, { headers });
  }
  return Response.json({ events: await recentEvents(since, site, visitor), summary: await eventSummary(), now: Date.now() }, { headers });
}
