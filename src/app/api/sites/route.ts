import { connection } from "next/server";
import { listSites } from "@/lib/event-store";

/** Sites that have sent tracker events, for the dashboard's data-source picker. */
export async function GET() {
  // Read at request time: otherwise this is prerendered once at build.
  await connection();
  return Response.json(await listSites(), { headers: { "Cache-Control": "no-store" } });
}
