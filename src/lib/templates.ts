/**
 * Workspace templates. Every template runs on the same analytics engine
 * (events → daily series → funnels → channels); what changes is the
 * vocabulary, the KPIs that matter and the shape of the funnel.
 */

export type TemplateId = "business" | "ecommerce" | "creator";

export type MetricFormat = "number" | "percent" | "currency" | "duration";

export interface FunnelStageDef {
  id: string;
  label: string;
  /** The tracked event that marks this stage. */
  event: string;
  /** Typical step conversion from the previous stage (0–1). Stage 0 ignores it. */
  rate: number;
  /** Benchmark step conversion used by the insight engine. */
  benchmark: number;
  description: string;
}

export interface ChannelDef {
  id: string;
  label: string;
  /** Share of top-of-funnel traffic. */
  share: number;
  /** Multiplier on downstream conversion (1 = average). */
  quality: number;
  /** Monthly spend in USD, 0 for organic. */
  spend: number;
}

export interface KpiDef {
  id: string;
  label: string;
  format: MetricFormat;
  hint: string;
  /** Lower is better (e.g. cost per lead). */
  invert?: boolean;
}

export interface TemplateDef {
  id: TemplateId;
  label: string;
  short: string;
  audience: string;
  description: string;
  question: string;
  /** Baseline daily top-of-funnel volume. */
  baseVolume: number;
  /** Average order / customer value in USD. */
  value: number;
  kpis: KpiDef[];
  funnel: FunnelStageDef[];
  channels: ChannelDef[];
  /** Label of the main trend metric (stage 1 usually). */
  trafficLabel: string;
  conversionLabel: string;
}

export const TEMPLATES: Record<TemplateId, TemplateDef> = {
  business: {
    id: "business",
    label: "Business",
    short: "Leads & enquiries",
    audience: "Small businesses, startups and agencies",
    description:
      "Track how people discover you, visit your website, enquire and become customers.",
    question: "Which channels bring enquiries that turn into customers?",
    baseVolume: 5200,
    value: 1200,
    trafficLabel: "Website visits",
    conversionLabel: "Customers",
    kpis: [
      { id: "visits", label: "Website visits", format: "number", hint: "Sessions on your site" },
      { id: "engagement", label: "Engagement rate", format: "percent", hint: "Sessions longer than 10s or with 2+ pages" },
      { id: "leads", label: "Enquiries", format: "number", hint: "Contact form, call and booking events" },
      { id: "customers", label: "Customers", format: "number", hint: "Enquiries marked as won" },
      { id: "cpl", label: "Cost per enquiry", format: "currency", hint: "Paid spend ÷ paid enquiries", invert: true },
    ],
    funnel: [
      { id: "discovery", label: "Discovery", event: "impression", rate: 1, benchmark: 1, description: "Search, social and ad impressions" },
      { id: "visit", label: "Website visit", event: "pageview", rate: 0.034, benchmark: 0.03, description: "Landed on any page" },
      { id: "enquiry", label: "Enquiry", event: "lead_submitted", rate: 0.041, benchmark: 0.05, description: "Submitted a form, called or booked" },
      { id: "customer", label: "Customer", event: "deal_won", rate: 0.24, benchmark: 0.2, description: "Enquiry converted to a paying customer" },
    ],
    channels: [
      { id: "search", label: "Organic search", share: 0.34, quality: 1.25, spend: 0 },
      { id: "google-ads", label: "Google Ads", share: 0.22, quality: 1.1, spend: 2400 },
      { id: "linkedin", label: "LinkedIn", share: 0.14, quality: 1.6, spend: 1500 },
      { id: "instagram", label: "Instagram", share: 0.18, quality: 0.55, spend: 900 },
      { id: "referral", label: "Referral", share: 0.07, quality: 1.4, spend: 0 },
      { id: "email", label: "Email", share: 0.05, quality: 1.3, spend: 120 },
    ],
  },
  ecommerce: {
    id: "ecommerce",
    label: "Website / E-commerce",
    short: "Visitors & purchases",
    audience: "Online stores, landing pages and content sites",
    description:
      "See how visitors browse, add to cart and check out — and where they leave.",
    question: "Where do shoppers drop out before they buy?",
    baseVolume: 9800,
    value: 64,
    trafficLabel: "Sessions",
    conversionLabel: "Purchases",
    kpis: [
      { id: "visits", label: "Sessions", format: "number", hint: "Visits to your store" },
      { id: "engagement", label: "Engagement rate", format: "percent", hint: "Sessions with a product view" },
      { id: "conversion", label: "Conversion rate", format: "percent", hint: "Purchases ÷ sessions" },
      { id: "customers", label: "Purchases", format: "number", hint: "Completed orders" },
      { id: "revenue", label: "Revenue", format: "currency", hint: "Order value of purchases" },
    ],
    funnel: [
      { id: "visit", label: "Visit", event: "pageview", rate: 1, benchmark: 1, description: "Session started" },
      { id: "product", label: "Product view", event: "product_viewed", rate: 0.58, benchmark: 0.55, description: "Opened a product page" },
      { id: "cart", label: "Add to cart", event: "added_to_cart", rate: 0.14, benchmark: 0.12, description: "Added at least one item" },
      { id: "checkout", label: "Checkout", event: "checkout_started", rate: 0.46, benchmark: 0.55, description: "Started checkout" },
      { id: "purchase", label: "Purchase", event: "order_completed", rate: 0.52, benchmark: 0.6, description: "Completed payment" },
    ],
    channels: [
      { id: "search", label: "Organic search", share: 0.3, quality: 1.15, spend: 0 },
      { id: "google-ads", label: "Google Shopping", share: 0.2, quality: 1.3, spend: 3800 },
      { id: "instagram", label: "Instagram", share: 0.22, quality: 0.7, spend: 2100 },
      { id: "tiktok", label: "TikTok", share: 0.12, quality: 0.5, spend: 1200 },
      { id: "email", label: "Email", share: 0.1, quality: 1.9, spend: 150 },
      { id: "direct", label: "Direct", share: 0.06, quality: 1.4, spend: 0 },
    ],
  },
  creator: {
    id: "creator",
    label: "Creator",
    short: "Audience & engagement",
    audience: "Creators, influencers and personal brands",
    description:
      "Follow how reach turns into profile visits, link clicks and subscribers.",
    question: "Which content grows my audience — not just my likes?",
    baseVolume: 42000,
    value: 8,
    trafficLabel: "Reach",
    conversionLabel: "Subscribers",
    kpis: [
      { id: "reach", label: "Reach", format: "number", hint: "Unique accounts that saw your content" },
      { id: "engagement", label: "Engagement rate", format: "percent", hint: "Likes, comments, shares and saves ÷ reach" },
      { id: "profile", label: "Profile visits", format: "number", hint: "Visits to your profile" },
      { id: "clicks", label: "Link clicks", format: "number", hint: "Clicks on your bio or post link" },
      { id: "customers", label: "New subscribers", format: "number", hint: "Newsletter or membership sign-ups" },
    ],
    funnel: [
      { id: "reach", label: "Reach", event: "impression", rate: 1, benchmark: 1, description: "Accounts that saw a post" },
      { id: "profile", label: "Profile visit", event: "profile_visit", rate: 0.031, benchmark: 0.03, description: "Opened your profile" },
      { id: "click", label: "Link click", event: "link_click", rate: 0.16, benchmark: 0.2, description: "Clicked your link in bio" },
      { id: "subscriber", label: "Subscriber", event: "subscribed", rate: 0.29, benchmark: 0.25, description: "Joined your newsletter" },
    ],
    channels: [
      { id: "instagram", label: "Instagram", share: 0.42, quality: 0.9, spend: 0 },
      { id: "tiktok", label: "TikTok", share: 0.31, quality: 0.6, spend: 0 },
      { id: "youtube", label: "YouTube", share: 0.17, quality: 1.7, spend: 0 },
      { id: "linkedin", label: "LinkedIn", share: 0.1, quality: 1.5, spend: 0 },
    ],
  },
};

export const TEMPLATE_LIST = Object.values(TEMPLATES);

export function isTemplateId(v: unknown): v is TemplateId {
  return v === "business" || v === "ecommerce" || v === "creator";
}
