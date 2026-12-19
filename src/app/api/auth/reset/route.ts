import { hashPassword, passwordProblem } from "@/lib/auth/core";
import { authConfig, crossSite, readJson, startSession, unavailable } from "@/lib/auth/session";
import { consumeReset, deleteOtherSessions, updateUser } from "@/lib/auth/store";

/** `{ token, password }` → sets a new password, signs out other devices and signs in here. */
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  if (!authConfig().accounts) return unavailable();
  const body = await readJson(request);
  const problem = passwordProblem(body?.password);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const userId = await consumeReset(String(body?.token ?? "").slice(0, 100));
  if (!userId) return Response.json({ error: "This reset link has expired or was already used. Ask for a new one." }, { status: 400 });
  await updateUser(userId, { passwordHash: await hashPassword(String(body?.password)) });
  await deleteOtherSessions(userId, null);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": await startSession(request, userId) } });
}
