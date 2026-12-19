import { crossSite, currentUser, readJson, signedOut } from "@/lib/auth/session";
import { siteFields } from "@/lib/auth/sites";
import { deleteSite, updateSite } from "@/lib/auth/store";
import { deleteSiteEvents } from "@/lib/event-store";

/** `{ name?, domain?, template? }` */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const { id } = await ctx.params;
  const parsed = siteFields((await readJson(request)) ?? {}, true);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  const site = await updateSite(user.id, id, parsed.fields);
  return site ? Response.json({ site }) : Response.json({ error: "No such site." }, { status: 404 });
}

/** Deletes the site and every event it collected. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const { id } = await ctx.params;
  if (!(await deleteSite(user.id, id))) return Response.json({ error: "No such site." }, { status: 404 });
  await deleteSiteEvents(id);
  return Response.json({ ok: true });
}
