import { eventSummary, recentEvents } from "@/lib/event-store";

/** Recent tracked events for the live feed. `?since=<ms>` returns only newer ones. */
export function GET(request: Request) {
  const url = new URL(request.url);
  const since = Number(url.searchParams.get("since") ?? 0) || 0;
  const site = url.searchParams.get("site") ?? undefined;
  return Response.json({ events: recentEvents(since, site), summary: eventSummary(), now: Date.now() });
}
