import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountView } from "@/components/views/account-view";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function Page() {
  return (
    <Suspense>
      <AccountView />
    </Suspense>
  );
}
