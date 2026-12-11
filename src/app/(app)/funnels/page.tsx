import type { Metadata } from "next";
import { FunnelsView } from "@/components/views/funnels-view";

export const metadata: Metadata = { title: "Funnel explorer" };

export default function Page() {
  return <FunnelsView />;
}
