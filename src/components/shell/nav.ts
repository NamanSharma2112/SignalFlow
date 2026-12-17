import {
  Activity,
  BarChart3,
  FlaskConical,
  Filter,
  Lightbulb,
  LayoutDashboard,
  Microscope,
  Megaphone,
  Radio,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  shortcut: string;
  description: string;
}

export const NAV: NavItem[] = [
  { href: "/overview", label: "Growth overview", icon: LayoutDashboard, shortcut: "G O", description: "How is my business growing?" },
  { href: "/lab", label: "Measurement lab", icon: Microscope, shortcut: "G L", description: "GA4 ecommerce events, dataLayer, event inspector and tracking QA." },
  { href: "/tracker", label: "Tracker setup", icon: Activity, shortcut: "G T", description: "Install the tracker on your site and watch events arrive." },
  { href: "/funnels", label: "Funnel explorer", icon: Filter, shortcut: "G F", description: "Where do people drop off?" },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone, shortcut: "G C", description: "Which channels bring results, not just clicks?" },
  { href: "/experiments", label: "Experiment studio", icon: FlaskConical, shortcut: "G E", description: "What should we test next?" },
  { href: "/insights", label: "Recommendations", icon: Lightbulb, shortcut: "G R", description: "What should I do next?" },
  { href: "/analytics", label: "Google Analytics", icon: BarChart3, shortcut: "G A", description: "Your GA4 property: users, channels, pages, funnel." },
  { href: "/social", label: "Social intelligence", icon: Radio, shortcut: "G S", description: "Which content grows my audience?" },
  { href: "/churn", label: "Churn prediction", icon: ShieldAlert, shortcut: "G P", description: "Which customers are about to leave, and why?" },
];
