import type { Metadata } from "next";
import { LabView } from "@/components/views/lab-view";

export const metadata: Metadata = { title: "Measurement lab" };

export default function Page() {
  return <LabView />;
}
