import type { Metadata } from "next";
import { TrackerView } from "@/components/views/tracker-view";

export const metadata: Metadata = { title: "Tracker setup" };

export default function Page() {
  return <TrackerView />;
}
