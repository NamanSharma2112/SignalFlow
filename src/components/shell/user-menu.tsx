"use client";

import { LogIn, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { signOut, useSession } from "@/lib/auth/client";
import { setWorkspace } from "@/lib/store";

/** Sign-in button, or the account menu once signed in. */
export function UserMenu() {
  const session = useSession();
  const router = useRouter();
  if (session.status === "loading") return <div className="size-8 animate-pulse rounded-full bg-muted" aria-hidden />;
  if (!session.user)
    return (
      <Button asChild size="sm" variant="outline">
        <Link href="/login">
          <LogIn data-icon="inline-start" /> Sign in
        </Link>
      </Button>
    );
  const u = session.user;
  const initial = (u.name || u.email).trim().charAt(0).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="rounded-full bg-foreground text-background hover:bg-foreground/85 hover:text-background" aria-label="Account menu">
          <span className="text-xs font-medium">{initial}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium">{u.name || "Your account"}</p>
          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <Settings /> Account & sites
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/tracker">
            <UserRound /> Tracker setup
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await signOut();
            setWorkspace({ source: { kind: "sample" } });
            router.push("/");
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
