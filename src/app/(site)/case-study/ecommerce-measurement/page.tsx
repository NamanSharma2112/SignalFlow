import type { Metadata } from "next";
import { CaseStudyPage } from "@/components/site/pages/case-study-page";

export const metadata: Metadata = {
  title: "Case study: end-to-end ecommerce measurement",
  description:
    "How SignalFlow instruments a store with GA4 ecommerce events, validates them with automated tracking QA, and turns them into funnels and experiments.",
};

export default function Page() {
  return <CaseStudyPage />;
}
