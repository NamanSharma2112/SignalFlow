import type { Metadata } from "next";
import { AnalyticsView } from "@/components/views/analytics-view";

export const metadata: Metadata = { title: "Google Analytics" };

export default function Page() {
  return <AnalyticsView />;
}
