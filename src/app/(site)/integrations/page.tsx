import type { Metadata } from "next";
import { IntegrationsPage } from "@/components/site/pages/integrations-page";

export const metadata: Metadata = { title: "Integrations", description: "Connect Google Analytics 4, the website tracker, Turso, social CSV exports and UTM links." };

export default function Page() {
  return <IntegrationsPage />;
}
