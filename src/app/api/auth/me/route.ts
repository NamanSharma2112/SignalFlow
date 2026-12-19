import { connection } from "next/server";
import { authConfig, currentUser, publicUser } from "@/lib/auth/session";

/** The signed-in user (or null) and what sign-in methods this deployment offers. */
export async function GET(request: Request) {
  await connection();
  const user = await currentUser(request);
  return Response.json({ user: user ? publicUser(user) : null, config: authConfig() }, { headers: { "Cache-Control": "no-store" } });
}
