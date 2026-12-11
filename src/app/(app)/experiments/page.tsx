import type { Metadata } from "next";
import { Suspense } from "react";
import { ExperimentsView } from "@/components/views/experiments-view";

export const metadata: Metadata = { title: "Experiment studio" };

export default function Page() {
  // useSearchParams (prefilled experiments) needs a Suspense boundary.
  return (
    <Suspense>
      <ExperimentsView />
    </Suspense>
  );
}
