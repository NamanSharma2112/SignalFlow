"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Shown wherever private data needs a signed-in user. */
export function SignInNotice({ what }: { what: string }) {
  const pathname = usePathname();
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-dashed bg-card p-4 text-sm">
      <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <p className="text-muted-foreground">
        {what} belongs to your account.{" "}
        <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="text-foreground underline underline-offset-2">
          Sign in
        </Link>{" "}
        or{" "}
        <Link href={`/signup?next=${encodeURIComponent(pathname)}`} className="text-foreground underline underline-offset-2">
          create a free account
        </Link>{" "}
        to see it. The Measurement lab and demo workspace work without one.
      </p>
    </div>
  );
}
