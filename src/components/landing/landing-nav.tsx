"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "#product", label: "Product" },
  { href: "#anatomy", label: "How funnels leak" },
  { href: "#modules", label: "Modules" },
  { href: "#tracker", label: "Tracker" },
];

export function LandingNav() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5 md:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label="SignalFlow home">
          <Logo className="size-6" />
          <span className="font-heading text-[22px] tracking-tight">SignalFlow</span>
        </Link>
        <nav aria-label="Sections" className="hidden flex-1 items-center justify-center gap-7 text-sm text-muted-foreground md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors duration-150 hover:text-foreground">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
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
          <Button asChild size="sm" className="rounded-full px-4">
            <Link href="/overview">Open demo</Link>
          </Button>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <div className="border-b border-dashed border-foreground/15" />
      </div>
    </header>
  );
}
