import type { Metadata } from "next";
import { LearnPage } from "@/components/site/pages/learn-page";

export const metadata: Metadata = { title: "How funnels leak", description: "Drop rates, conversion and where to fix first, explained with an interactive funnel machine." };

export default function Page() {
  return <LearnPage />;
}
