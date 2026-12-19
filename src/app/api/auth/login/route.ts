import { clientIp, DUMMY_HASH, normaliseEmail, verifyPassword } from "@/lib/auth/core";
import { authConfig, crossSite, publicUser, readJson, startSession, unavailable } from "@/lib/auth/session";
import { overLimit, userForLogin } from "@/lib/auth/store";

const WRONG = "That email and password don't match.";

/** `{ email, password }` → signs in. Limited per network and per account. */
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  if (!authConfig().accounts) return unavailable();

  const body = await readJson(request);
  const email = normaliseEmail(body?.email);
  const password = String(body?.password ?? "");
  if (!email || !password) return Response.json({ error: WRONG }, { status: 401 });

  const [byIp, byEmail] = await Promise.all([
    overLimit(`login-ip:${clientIp(request)}`, 30, 15 * 60_000),
    overLimit(`login-email:${email}`, 10, 15 * 60_000),
  ]);
  if (byIp || byEmail) return Response.json({ error: "Too many attempts. Wait 15 minutes and try again." }, { status: 429 });

  const found = await userForLogin(email);
  // Always run the hash so response time doesn't reveal whether the account exists.
  const ok = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);
  if (!found || !found.passwordHash || !ok) {
    const error = found && !found.passwordHash ? "This account signs in with Google. Use “Continue with Google”." : WRONG;
    return Response.json({ error }, { status: 401 });
  }
  return Response.json({ user: publicUser(found.user) }, { headers: { "Set-Cookie": await startSession(request, found.user.id) } });
}
