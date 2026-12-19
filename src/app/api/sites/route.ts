import { connection } from "next/server";
import { crossSite, currentUser, isOwner, readJson, signedOut } from "@/lib/auth/session";
import { CLAIMABLE_ID, LAB_SITE, siteFields } from "@/lib/auth/sites";
import { createSite, listSites, MAX_SITES, siteExists } from "@/lib/auth/store";
import { siteStats, storageKind } from "@/lib/event-store";

/** The signed-in user's sites with their event counts. */
export async function GET(request: Request) {
  await connection();
  const user = await currentUser(request);
  if (!user) return signedOut();
  const sites = await listSites(user.id);
  const { sites: stats } = await siteStats(sites.map((s) => s.id));
  const by = new Map(stats.map((s) => [s.site, s]));
  return Response.json(
    {
      storage: storageKind(),
      sites: sites.map((s) => ({ ...s, site: s.id, events: by.get(s.id)?.events ?? 0, sessions: by.get(s.id)?.sessions ?? 0, lastSeen: by.get(s.id)?.lastSeen ?? 0 })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** `{ name, domain?, template? }` → a new site with its own tracking ID. */
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const body = (await readJson(request)) ?? {};
  const parsed = siteFields(body, false);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  if ((await listSites(user.id)).length >= MAX_SITES) return Response.json({ error: `You can have up to ${MAX_SITES} sites.` }, { status: 400 });

  // The deployment owner can claim an existing site ID, to keep events sent before accounts existed.
  let id: string | undefined;
  if (typeof body.id === "string" && body.id) {
    if (!isOwner(user)) return Response.json({ error: "Only the deployment owner can choose a site ID." }, { status: 403 });
    if (!CLAIMABLE_ID.test(body.id) || body.id === LAB_SITE) return Response.json({ error: "That site ID can't be used." }, { status: 400 });
    if (await siteExists(body.id)) return Response.json({ error: "That site ID is already registered." }, { status: 409 });
    id = body.id;
  }

  const site = await createSite(user.id, { name: parsed.fields.name!, domain: parsed.fields.domain ?? "", template: parsed.fields.template ?? "ecommerce", id });
  return Response.json({ site: { ...site, site: site.id, events: 0, sessions: 0, lastSeen: 0 } }, { status: 201 });
}
