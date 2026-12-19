import { currentUser, signedOut } from "@/lib/auth/session";
import { LAB_SITE } from "@/lib/auth/sites";
import { listSites } from "@/lib/auth/store";
import { eventSummary, recentEvents, storageKind } from "@/lib/event-store";

/**
 * Recent tracked events for the signed-in user's sites. `?since=<ms>` returns
 * only newer ones, `?site=` one of their sites. The Measurement lab's demo
 * store is public, but each browser only sees its own visitor's events.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const since = Number(url.searchParams.get("since") ?? 0) || 0;
  const site = url.searchParams.get("site") ?? undefined;
  const visitor = url.searchParams.get("visitor")?.slice(0, 80) || undefined;
  const headers = { "Cache-Control": "no-store" };

  if (site === LAB_SITE) {
    if (!visitor) return Response.json({ error: "`visitor` is required for the lab" }, { status: 400 });
    const summary = { total: 0, sessions: 0, visitors: 0, byName: [], storage: storageKind() };
    return Response.json({ events: await recentEvents(since, [LAB_SITE], visitor), summary, now: Date.now() }, { headers });
  }

  const user = await currentUser(request);
  if (!user) return signedOut();
  const mine = (await listSites(user.id)).map((s) => s.id);
  if (site && !mine.includes(site)) return Response.json({ error: "No such site." }, { status: 404 });
  const scope = site ? [site] : mine;
  const [events, summary] = await Promise.all([recentEvents(since, scope, visitor), eventSummary(scope)]);
  return Response.json({ events, summary, now: Date.now() }, { headers });
}
