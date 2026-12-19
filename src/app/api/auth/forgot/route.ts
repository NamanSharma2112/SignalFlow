import { clientIp, normaliseEmail } from "@/lib/auth/core";
import { sendEmail } from "@/lib/auth/email";
import { authConfig, crossSite, readJson, unavailable } from "@/lib/auth/session";
import { createReset, overLimit, userForLogin } from "@/lib/auth/store";
import { siteUrl } from "@/lib/site-url";

/** `{ email }` → emails a one-hour reset link. Answers the same whether or not the account exists. */
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const config = authConfig();
  if (!config.accounts) return unavailable();
  if (!config.email && process.env.NODE_ENV === "production")
    return Response.json({ error: "Password reset by email isn't set up on this deployment." }, { status: 501 });

  const body = await readJson(request);
  const email = normaliseEmail(body?.email);
  if (!email) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  if ((await overLimit(`forgot-ip:${clientIp(request)}`, 10, 3_600_000)) || (await overLimit(`forgot:${email}`, 3, 3_600_000)))
    return Response.json({ error: "Too many reset requests. Try again in an hour." }, { status: 429 });

  const found = await userForLogin(email);
  if (found) {
    const token = await createReset(found.user.id);
    const origin = process.env.NODE_ENV === "production" ? siteUrl() : new URL(request.url).origin;
    await sendEmail(
      email,
      "Reset your SignalFlow password",
      `Someone asked to reset the password for this SignalFlow account.\n\nReset it here (the link works for one hour):\n${origin}/reset?token=${token}\n\nIf it wasn't you, ignore this email; your password stays the same.`,
    );
  }
  return Response.json({ ok: true });
}
