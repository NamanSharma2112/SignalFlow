import type { Metadata } from "next";
import { SocialView } from "@/components/views/social-view";

export const metadata: Metadata = { title: "Social intelligence" };

export default function Page() {
  return <SocialView />;
}
