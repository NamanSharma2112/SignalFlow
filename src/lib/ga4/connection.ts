import "server-only";
import { decrypt } from "../auth/core";
import { accessTokenFromRefresh, type Ga4Property, listProperties } from "../auth/google";
import { authSecret, isOwner } from "../auth/session";
import { type Ga4Connection, getGa4Connection, type User } from "../auth/store";
import { ga4Config, type Ga4Source, parseServiceAccount, serviceAccountSource } from "./client";

/** How a user's credentials get an access token, ignoring which property is chosen. */
export function tokenFor(c: Ga4Connection, userId: string): () => Promise<string> {
  const secret = authSecret();
  if (!secret) return () => Promise.reject(new Error("AUTH_SECRET isn't set on this deployment."));
  if (c.method === "oauth") return () => accessTokenFromRefresh(decrypt(c.secret, secret));
  const sa = parseServiceAccount(decrypt(c.secret, secret));
  if (!sa) return () => Promise.reject(new Error("The saved service-account key can't be read. Connect again."));
  return serviceAccountSource({ ...sa, propertyId: "" }, userId).token;
}

export type Resolved =
  | { kind: "user"; connection: Ga4Connection; source: Ga4Source | null }
  | { kind: "owner-env"; source: Ga4Source }
  | { kind: "none"; missing?: string[] };

/** The GA4 property this user reads: their own connection, or (for the deployment owner) the env property. */
export async function resolveGa4(user: User): Promise<Resolved> {
  const c = await getGa4Connection(user.id);
  if (c) {
    const source = c.propertyId ? { propertyId: c.propertyId, cacheKey: user.id, token: tokenFor(c, user.id) } : null;
    return { kind: "user", connection: c, source };
  }
  if (isOwner(user)) {
    const env = ga4Config();
    if (!("missing" in env)) return { kind: "owner-env", source: serviceAccountSource(env) };
    return { kind: "none", missing: env.missing };
  }
  return { kind: "none" };
}

export async function propertiesFor(c: Ga4Connection, userId: string): Promise<Ga4Property[]> {
  return listProperties(await tokenFor(c, userId)());
}
