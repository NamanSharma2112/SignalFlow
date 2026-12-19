import { connection as dynamic } from "next/server";
import { encrypt } from "@/lib/auth/core";
import { authConfig, authSecret, crossSite, currentUser, readJson, signedOut } from "@/lib/auth/session";
import { deleteGa4Connection, getGa4Connection, saveGa4Connection, setGa4Property } from "@/lib/auth/store";
import { checkAccess, parseServiceAccount, serviceAccountSource } from "@/lib/ga4/client";
import { propertiesFor, resolveGa4, tokenFor } from "@/lib/ga4/connection";

const propertyId = (v: unknown) => String(v ?? "").replace(/^properties\//, "").trim();

/** Connection status, without any secret. */
export async function GET(request: Request) {
  await dynamic();
  const user = await currentUser(request);
  if (!user) return signedOut();
  const r = await resolveGa4(user);
  const config = authConfig();
  const base = { googleAvailable: config.google, encryption: config.encryption };
  if (r.kind === "user")
    return Response.json({ ...base, connected: true, method: r.connection.method, accountEmail: r.connection.accountEmail, propertyId: r.connection.propertyId, propertyName: r.connection.propertyName });
  if (r.kind === "owner-env") return Response.json({ ...base, connected: true, method: "deployment", accountEmail: "", propertyId: r.source.propertyId, propertyName: "Deployment property (env)" });
  return Response.json({ ...base, connected: false });
}

/** `{ serviceAccountJson, propertyId }` → checks access, then stores the key encrypted. */
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const secret = authSecret();
  if (!secret) return Response.json({ error: "This deployment has no AUTH_SECRET, so it can't store keys safely." }, { status: 503 });
  const body = (await readJson(request, 20_000)) ?? {};
  const sa = parseServiceAccount(String(body.serviceAccountJson ?? ""));
  if (!sa) return Response.json({ error: "Paste the whole JSON key file of a Google Cloud service account." }, { status: 400 });
  const id = propertyId(body.propertyId);
  if (!/^\d{4,15}$/.test(id)) return Response.json({ error: "The property ID is a number, like 412345678 (not the G- measurement ID)." }, { status: 400 });

  try {
    await checkAccess(serviceAccountSource({ ...sa, propertyId: id }, `check:${user.id}`));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Access check failed";
    return Response.json({ error: `Google Analytics said: ${msg}. Add ${sa.clientEmail} as a Viewer on the property, and enable the Analytics Data API.` }, { status: 400 });
  }
  await saveGa4Connection(user.id, { method: "service-account", secret: encrypt(String(body.serviceAccountJson), secret), accountEmail: sa.clientEmail, propertyId: id, propertyName: `Property ${id}` });
  return Response.json({ ok: true });
}

/** `{ propertyId }` → chooses which property an existing connection reads. */
export async function PUT(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const c = await getGa4Connection(user.id);
  if (!c) return Response.json({ error: "Connect Google Analytics first." }, { status: 400 });
  const id = propertyId(((await readJson(request)) ?? {}).propertyId);
  if (!/^\d{4,15}$/.test(id)) return Response.json({ error: "Choose a property." }, { status: 400 });

  let name = `Property ${id}`;
  try {
    const props = await propertiesFor(c, user.id);
    const found = props.find((p) => p.id === id);
    if (c.method === "oauth" && !found) return Response.json({ error: "Your Google account can't read that property." }, { status: 403 });
    if (found) name = found.account ? `${found.name} · ${found.account}` : found.name;
  } catch {
    // Admin API unavailable (e.g. a service account without it): the access check below decides.
  }
  try {
    await checkAccess({ propertyId: id, cacheKey: user.id, token: tokenFor(c, user.id) });
  } catch (e) {
    return Response.json({ error: `Google Analytics said: ${e instanceof Error ? e.message : "no access"}` }, { status: 400 });
  }
  await setGa4Property(user.id, id, name);
  return Response.json({ ok: true, propertyId: id, propertyName: name });
}

/** Forgets the stored credentials. (Revoke OAuth access at myaccount.google.com/permissions.) */
export async function DELETE(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  await deleteGa4Connection(user.id);
  return Response.json({ ok: true });
}
