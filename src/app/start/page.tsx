import type { Metadata } from "next";
import { OnboardingView } from "@/components/views/onboarding-view";

export const metadata: Metadata = { title: "Set up your workspace" };

export default function StartPage() {
  return <OnboardingView />;
}
