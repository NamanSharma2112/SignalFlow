import { clientIp, hashPassword, normaliseEmail, passwordProblem } from "@/lib/auth/core";
import { authConfig, crossSite, publicUser, readJson, startSession, unavailable } from "@/lib/auth/session";
import { createUser, overLimit } from "@/lib/auth/store";

/** `{ email, password, name? }` → creates the account and signs it in. */
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  if (!authConfig().accounts) return unavailable();
  if (await overLimit(`signup:${clientIp(request)}`, 10, 3_600_000))
    return Response.json({ error: "Too many sign-ups from this network. Try again in an hour." }, { status: 429 });

  const body = await readJson(request);
  const email = normaliseEmail(body?.email);
  if (!email) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  const problem = passwordProblem(body?.password);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const name = String(body?.name ?? "").trim().slice(0, 80);

  const user = await createUser(email, name, await hashPassword(String(body?.password)));
  if (!user) return Response.json({ error: "An account with that email already exists. Sign in instead." }, { status: 409 });
  return Response.json({ user: publicUser(user) }, { status: 201, headers: { "Set-Cookie": await startSession(request, user.id) } });
}
