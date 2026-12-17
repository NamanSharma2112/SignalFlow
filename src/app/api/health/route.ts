import { connection } from "next/server";
import { accessMode } from "@/lib/access";
import { health } from "@/lib/event-store";

/** Storage and access status. Holds no event data, so it needs no key. */
export async function GET() {
  await connection();
  const h = await health();
  return Response.json({ ...h, access: accessMode() }, { status: h.database === "error" ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
