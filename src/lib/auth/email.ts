import "server-only";

/**
 * Transactional email through Resend's HTTP API (RESEND_API_KEY + EMAIL_FROM).
 * Without them, nothing is sent: in development the message is logged instead.
 */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") console.info(`[email to ${to}] ${subject}\n${text}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
    cache: "no-store",
  });
  return res.ok;
}
