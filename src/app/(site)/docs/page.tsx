import type { Metadata } from "next";
import { DocsPage } from "@/components/site/pages/docs-page";

export const metadata: Metadata = { title: "Docs", description: "Install the tracker, send custom events, connect GA4 and deploy SignalFlow on Vercel." };

export default function Page() {
  return <DocsPage />;
}
