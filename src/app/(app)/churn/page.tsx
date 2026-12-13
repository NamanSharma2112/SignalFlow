import type { Metadata } from "next";
import { ChurnView } from "@/components/views/churn-view";

export const metadata: Metadata = { title: "Churn prediction" };

export default function Page() {
  return <ChurnView />;
}
