/**
 * The public origin, for absolute URLs in metadata, the sitemap and robots.txt.
 * Set NEXT_PUBLIC_SITE_URL for a custom domain; on Vercel the production
 * domain is used automatically.
 */
export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}
