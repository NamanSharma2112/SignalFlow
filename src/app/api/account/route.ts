import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/core";
import { clearSessionCookie, crossSite, currentUser, publicUser, readJson, sessionToken, signedOut } from "@/lib/auth/session";
import { deleteOtherSessions, deleteUser, passwordHashOf, updateUser, userById } from "@/lib/auth/store";
import { deleteSiteEvents } from "@/lib/event-store";

/** `{ name?, currentPassword?, newPassword? }`. A password change signs out other devices. */
export async function PATCH(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const body = (await readJson(request)) ?? {};

  if (typeof body.name === "string") await updateUser(user.id, { name: body.name.trim() });
  if (body.newPassword !== undefined) {
    const problem = passwordProblem(body.newPassword);
    if (problem) return Response.json({ error: problem }, { status: 400 });
    const existing = await passwordHashOf(user.id);
    if (existing && !(await verifyPassword(String(body.currentPassword ?? ""), existing)))
      return Response.json({ error: "Your current password is wrong." }, { status: 401 });
    await updateUser(user.id, { passwordHash: await hashPassword(String(body.newPassword)) });
    await deleteOtherSessions(user.id, sessionToken(request));
  }
  return Response.json({ user: publicUser((await userById(user.id))!) });
}

/** `{ confirm: "<email>" }` → deletes the account, its sites, their events and its GA4 connection. */
export async function DELETE(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const user = await currentUser(request);
  if (!user) return signedOut();
  const body = (await readJson(request)) ?? {};
  if (String(body.confirm ?? "").trim().toLowerCase() !== user.email)
    return Response.json({ error: "Type your email address to confirm." }, { status: 400 });
  const sites = await deleteUser(user.id);
  for (const site of sites) await deleteSiteEvents(site);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie(request) } });
}
