"use client";

import { Menu, Moon, Search, Sun } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useState } from "react";
import { useCommandMenu } from "@/components/command/command-provider";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useSession } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { SITE_PAGES } from "./pages";

const LINKS = SITE_PAGES.filter((p) => p.nav);

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function SiteNav() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { setOpen: openCommand } = useCommandMenu();
  const [menu, setMenu] = useState(false);
  const session = useSession();

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-5 md:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label="SignalFlow home">
          <Logo className="size-6" />
          <span className="font-heading text-[22px] tracking-tight">SignalFlow</span>
        </Link>

        <nav aria-label="Main" className="hidden flex-1 items-center justify-center gap-1 text-sm md:flex">
          {LINKS.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-md px-3 py-1.5 transition-colors duration-150",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
                {active && (
                  <motion.span
                    layoutId="site-nav-active"
                    className="absolute inset-x-3 -bottom-[11px] h-px bg-signal"
                    transition={{ type: "spring", duration: 0.35, bounce: 0 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openCommand(true)}
            className="hidden gap-2 bg-card text-muted-foreground sm:inline-flex"
            aria-label="Search (Command K)"
          >
            <Search className="size-3.5" />
            <span>Search</span>
            <kbd className="font-mono text-[10px] opacity-70">⌘K</kbd>
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="text-muted-foreground"
          >
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button>
          {session.status === "ready" && !session.user && (
            <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
          )}
          <Button asChild size="sm" className="hidden rounded-full px-4 sm:inline-flex">
            <Link href={session.user ? "/account" : "/overview"}>{session.user ? "Your sites" : "Open demo"}</Link>
          </Button>

          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[82%] max-w-xs gap-0 p-0">
              <SheetHeader className="border-b">
                <SheetTitle className="font-heading text-2xl font-normal">SignalFlow</SheetTitle>
                <SheetDescription>Growth Measurement &amp; Intelligence Platform</SheetDescription>
              </SheetHeader>
              <nav aria-label="Main" className="flex flex-col p-2">
                {SITE_PAGES.filter((p) => p.href !== "/start").map((p) => {
                  const active = p.href === "/" ? pathname === "/" : isActive(pathname, p.href);
                  return (
                    <Link
                      key={p.href}
                      href={p.href}
                      onClick={() => setMenu(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors duration-150",
                        active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <p.icon className={cn("size-4", active && "text-signal")} />
                      {p.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-auto grid gap-2 border-t p-4">
                <Button
                  variant="outline"
                  className="justify-start gap-2"
                  onClick={() => {
                    setMenu(false);
                    openCommand(true);
                  }}
                >
                  <Search className="size-4" /> Search
                </Button>
                <Button asChild>
                  <Link href="/overview" onClick={() => setMenu(false)}>
                    Open demo
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href={session.user ? "/account" : "/login"} onClick={() => setMenu(false)}>
                    {session.user ? "Your sites" : "Sign in"}
                  </Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <div className="border-b border-dashed border-foreground/15" />
      </div>
    </header>
  );
}
