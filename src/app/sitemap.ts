import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

const PAGES: [path: string, priority: number][] = [
  ["/", 1],
  ["/case-study/ecommerce-measurement", 0.9],
  ["/lab", 0.9],
  ["/product", 0.7],
  ["/docs", 0.7],
  ["/integrations", 0.6],
  ["/learn", 0.6],
  ["/overview", 0.6],
  ["/funnels", 0.6],
  ["/campaigns", 0.5],
  ["/experiments", 0.5],
  ["/insights", 0.5],
  ["/analytics", 0.5],
  ["/social", 0.4],
  ["/churn", 0.4],
  ["/tracker", 0.4],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return PAGES.map(([path, priority]) => ({ url: base + path, changeFrequency: "monthly", priority }));
}
