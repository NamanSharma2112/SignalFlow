import { connection } from "next/server";
import { authConfig } from "@/lib/auth/session";
import { health } from "@/lib/event-store";

/** Storage and sign-in status. Holds no user data. */
export async function GET() {
  await connection();
  const h = await health();
  return Response.json({ ...h, auth: authConfig() }, { status: h.database === "error" ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
