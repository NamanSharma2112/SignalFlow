import { setCookie } from "@/lib/auth/core";
import { OAUTH_COOKIE, safeNext, startAuth } from "@/lib/auth/google";
import { authConfig, currentUser } from "@/lib/auth/session";

/** `?intent=login|ga4&next=/path` → redirects to Google's consent screen. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const intent = q.get("intent") === "ga4" ? "ga4" : "login";
  const next = safeNext(q.get("next"), intent === "ga4" ? "/account#ga4" : "/overview");
  const back = (error: string) => Response.redirect(new URL(`${intent === "ga4" ? "/account" : "/login"}?error=${encodeURIComponent(error)}`, request.url), 303);

  if (!authConfig().google) return back("Google sign-in isn't set up on this deployment.");
  const user = intent === "ga4" ? await currentUser(request) : null;
  if (intent === "ga4" && !user) return Response.redirect(new URL("/login?next=/account", request.url), 303);

  const { url, cookie } = startAuth(request, intent, user?.email);
  return new Response(null, {
    status: 303,
    headers: { Location: url, "Set-Cookie": setCookie(request, OAUTH_COOKIE, JSON.stringify({ ...JSON.parse(cookie), next }), 600) },
  });
}
