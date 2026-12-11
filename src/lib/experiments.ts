import type { TemplateId } from "./templates";
import type { VariantResult } from "./stats";

export type ExperimentStatus = "Running" | "Completed" | "Draft";

export interface Experiment {
  id: string;
  name: string;
  hypothesis: string;
  metric: string;
  surface: "Landing page" | "CTA" | "Campaign creative" | "Email" | "Checkout" | "Content";
  status: ExperimentStatus;
  startedAt: string;
  a: VariantResult;
  b: VariantResult;
  learnings?: string;
  sample?: boolean;
}

export const SEED_EXPERIMENTS: Record<TemplateId, Experiment[]> = {
  business: [
    {
      id: "b-1",
      name: "Start Free Trial vs Get Started",
      hypothesis:
        "Changing the hero CTA from “Get Started” to “Book a free consultation” will increase enquiry conversions because it tells visitors exactly what happens next.",
      metric: "Enquiry rate",
      surface: "CTA",
      status: "Completed",
      startedAt: "28 days ago",
      a: { name: "Get Started", visitors: 6120, conversions: 214 },
      b: { name: "Book a free consultation", visitors: 6088, conversions: 281 },
      learnings:
        "Specific, low-commitment CTAs outperform vague ones. Rolled out to Services and Pricing pages.",
      sample: true,
    },
    {
      id: "b-2",
      name: "Testimonials above the fold",
      hypothesis:
        "Moving client logos and one testimonial above the fold will increase enquiries from first-time visitors.",
      metric: "Enquiry rate",
      surface: "Landing page",
      status: "Running",
      startedAt: "9 days ago",
      a: { name: "Control", visitors: 2104, conversions: 79 },
      b: { name: "Social proof first", visitors: 2087, conversions: 88 },
      sample: true,
    },
    {
      id: "b-3",
      name: "LinkedIn carousel vs video ad",
      hypothesis: "A founder-story carousel will drive cheaper enquiries than a 30s video ad on LinkedIn.",
      metric: "Click-to-enquiry rate",
      surface: "Campaign creative",
      status: "Completed",
      startedAt: "41 days ago",
      a: { name: "Video ad", visitors: 3420, conversions: 96 },
      b: { name: "Carousel", visitors: 3391, conversions: 104 },
      learnings: "No meaningful difference. Keep both formats and test the message instead of the format.",
      sample: true,
    },
  ],
  ecommerce: [
    {
      id: "e-1",
      name: "Guest checkout by default",
      hypothesis:
        "Making guest checkout the default (instead of forcing account creation) will increase checkout completion, because 1 in 4 shoppers leave on the sign-up step.",
      metric: "Checkout → purchase",
      surface: "Checkout",
      status: "Completed",
      startedAt: "34 days ago",
      a: { name: "Account required", visitors: 4810, conversions: 2381 },
      b: { name: "Guest by default", visitors: 4795, conversions: 2667 },
      learnings: "Shipped to 100%. Purchase completion is up ~12% since rollout.",
      sample: true,
    },
    {
      id: "e-2",
      name: "Free shipping threshold banner",
      hypothesis: "Showing “$12 away from free shipping” in the cart will increase add-to-cart value and purchases.",
      metric: "Cart → checkout",
      surface: "Landing page",
      status: "Running",
      startedAt: "6 days ago",
      a: { name: "No banner", visitors: 1630, conversions: 742 },
      b: { name: "Threshold banner", visitors: 1652, conversions: 781 },
      sample: true,
    },
    {
      id: "e-3",
      name: "UGC vs studio product photos",
      hypothesis: "Customer photos on product pages will make products feel more trustworthy and raise add-to-cart rate.",
      metric: "Product view → cart",
      surface: "Content",
      status: "Running",
      startedAt: "13 days ago",
      a: { name: "Studio photos", visitors: 8420, conversions: 1137 },
      b: { name: "UGC photos", visitors: 8391, conversions: 1206 },
      sample: true,
    },
  ],
  creator: [
    {
      id: "c-1",
      name: "Lead magnet in bio",
      hypothesis:
        "Offering a free guide in the bio link will turn more link clicks into subscribers than a plain newsletter sign-up.",
      metric: "Click → subscriber",
      surface: "Landing page",
      status: "Completed",
      startedAt: "30 days ago",
      a: { name: "Newsletter page", visitors: 3820, conversions: 917 },
      b: { name: "Free guide", visitors: 3794, conversions: 1214 },
      learnings: "Free guide wins clearly. Next: test guide topics.",
      sample: true,
    },
    {
      id: "c-2",
      name: "Face vs text thumbnail",
      hypothesis: "Thumbnails with a face will get more clicks than text-only thumbnails on YouTube.",
      metric: "Impression CTR",
      surface: "Content",
      status: "Running",
      startedAt: "5 days ago",
      a: { name: "Text only", visitors: 9100, conversions: 412 },
      b: { name: "Face + 3 words", visitors: 9080, conversions: 451 },
      sample: true,
    },
    {
      id: "c-3",
      name: "Hook in first 2 seconds",
      hypothesis: "Opening reels with the result first (not an intro) will increase profile visits per view.",
      metric: "View → profile visit",
      surface: "Content",
      status: "Draft",
      startedAt: "—",
      a: { name: "Intro first", visitors: 0, conversions: 0 },
      b: { name: "Result first", visitors: 0, conversions: 0 },
      sample: true,
    },
  ],
};
