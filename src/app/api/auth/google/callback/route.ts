import { cookieValue, encrypt, setCookie } from "@/lib/auth/core";
import { exchangeCode, GA4_SCOPE, OAUTH_COOKIE, safeNext } from "@/lib/auth/google";
import { authSecret, currentUser, startSession } from "@/lib/auth/session";
import { createUser, linkGoogle, saveGa4Connection, userByGoogle, userForLogin } from "@/lib/auth/store";

/** Google redirects here after consent. Finishes sign-in or saves the GA4 grant. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  let saved: { state?: string; verifier?: string; intent?: string; next?: string } = {};
  try {
    saved = JSON.parse(cookieValue(request, OAUTH_COOKIE) ?? "{}");
  } catch {
    // treated as a missing cookie below
  }
  const intent = saved.intent === "ga4" ? "ga4" : "login";
  const clear = setCookie(request, OAUTH_COOKIE, "", 0);
  const redirect = (path: string, cookies: string[] = []) => {
    const headers = new Headers({ Location: new URL(path, request.url).toString() });
    for (const c of [clear, ...cookies]) headers.append("Set-Cookie", c);
    return new Response(null, { status: 303, headers });
  };
  const fail = (message: string) => redirect(`${intent === "ga4" ? "/account" : "/login"}?error=${encodeURIComponent(message)}`);

  if (url.searchParams.get("error")) return fail("Google sign-in was cancelled.");
  const code = url.searchParams.get("code");
  if (!code || !saved.state || !saved.verifier || url.searchParams.get("state") !== saved.state)
    return fail("That sign-in link expired. Try again.");

  let g;
  try {
    g = await exchangeCode(request, code, saved.verifier);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Google sign-in failed");
  }
  const next = safeNext(saved.next, intent === "ga4" ? "/account#ga4" : "/overview");

  if (intent === "ga4") {
    const user = await currentUser(request);
    if (!user) return redirect("/login?next=/account");
    if (!g.scope.split(" ").includes(GA4_SCOPE)) return fail("Google Analytics access wasn't granted. Tick the Analytics box on Google's screen.");
    if (!g.refreshToken) return fail("Google didn't return long-term access. Remove SignalFlow at myaccount.google.com/permissions and connect again.");
    const secret = authSecret();
    if (!secret) return fail("This deployment has no AUTH_SECRET, so it can't store Google access safely.");
    await saveGa4Connection(user.id, { method: "oauth", secret: encrypt(g.refreshToken, secret), accountEmail: g.email, propertyId: "", propertyName: "" });
    return redirect("/account?ga4=choose#ga4");
  }

  if (!g.emailVerified) return fail("Your Google email address isn't verified.");
  let user = await userByGoogle(g.sub);
  if (!user) {
    const signedIn = await currentUser(request);
    if (signedIn) {
      // "Link Google" from the account page: the session already proves who this is.
      await linkGoogle(signedIn.id, g.sub);
      user = signedIn;
    } else if (await userForLogin(g.email)) {
      // Sign-up emails aren't verified, so auto-linking would let someone who
      // pre-registered this address keep access. Ask for the password first.
      return fail("An account with this email already exists. Sign in with your password, then link Google from your account page.");
    } else {
      user = await createUser(g.email, g.name, null, g.sub);
      if (!user) return fail("Couldn't create the account. Try again.");
    }
  }
  return redirect(next, [await startSession(request, user.id)]);
}
