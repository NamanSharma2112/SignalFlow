import type { Metadata } from "next";
import { TrackerView } from "@/components/views/tracker-view";

export const metadata: Metadata = { title: "Measurement lab" };

export default function Page() {
  return <TrackerView />;
}
