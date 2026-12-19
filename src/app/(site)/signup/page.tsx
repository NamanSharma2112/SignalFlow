import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Create an account", robots: { index: true } };

export default function Page() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
