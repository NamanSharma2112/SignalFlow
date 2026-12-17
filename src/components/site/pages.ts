import { BookOpen, Boxes, FileText, Droplets, Home, Plug, Rocket, type LucideIcon } from "lucide-react";

export interface SitePage {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
  /** Shown in the top navbar. */
  nav?: boolean;
}

/** The public site. The dashboard's own modules live in shell/nav.ts. */
export const SITE_PAGES: SitePage[] = [
  { href: "/", label: "Home", icon: Home, description: "Growth measurement and intelligence" },
  { href: "/product", label: "Product", icon: Boxes, description: "Six modules on one engine", nav: true },
  { href: "/learn", label: "How funnels leak", icon: Droplets, description: "Drop rates, explained with a machine", nav: true },
  { href: "/integrations", label: "Integrations", icon: Plug, description: "GA4, the tracker, CSV imports and UTMs", nav: true },
  { href: "/case-study/ecommerce-measurement", label: "Case study", icon: FileText, description: "End-to-end ecommerce measurement, built and tested", nav: true },
  { href: "/docs", label: "Docs", icon: BookOpen, description: "Install the tracker and connect GA4", nav: true },
  { href: "/start", label: "Get started", icon: Rocket, description: "Set up your workspace" },
];
