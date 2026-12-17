import type { Metadata } from "next";
import { AccessView } from "@/components/shell/access";

export const metadata: Metadata = { title: "Access" };

export default function Page() {
  return <AccessView />;
}
