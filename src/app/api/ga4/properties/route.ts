import { connection as dynamic } from "next/server";
import { currentUser, signedOut } from "@/lib/auth/session";
import { getGa4Connection } from "@/lib/auth/store";
import { propertiesFor } from "@/lib/ga4/connection";

/** GA4 properties the user's connection can read, to choose from. */
export async function GET(request: Request) {
  await dynamic();
  const user = await currentUser(request);
  if (!user) return signedOut();
  const c = await getGa4Connection(user.id);
  if (!c) return Response.json({ error: "Connect Google Analytics first." }, { status: 400 });
  try {
    return Response.json({ properties: await propertiesFor(c, user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Couldn't list properties" }, { status: 502 });
  }
}
