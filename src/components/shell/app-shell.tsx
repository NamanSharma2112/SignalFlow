"use client";

import { Command as CommandIcon, Moon, PanelLeft, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RANGES, type RangeId } from "@/lib/data";
import { setWorkspace, useHydrated, useWorkspace } from "@/lib/store";
import { TEMPLATE_LIST, isTemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { useCommandMenu } from "@/components/command/command-provider";
import { DataSourcePicker, LiveBanner } from "./data-source";
import { NAV } from "./nav";
import { UserMenu } from "./user-menu";

/** Pages built from the workspace dataset, so live mode changes them. */
const LIVE_PAGES = ["/overview", "/funnels", "/campaigns", "/insights", "/experiments"];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const { resolvedTheme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const { setOpen: setCmdOpen } = useCommandMenu();

  // ⌘B toggles the sidebar, "g <key>" jumps between modules. (⌘K is global: see CommandProvider.)
  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.closest("input, textarea, select, [contenteditable=true]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((c) => !c);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "g") {
        pendingG = Date.now();
        return;
      }
      if (Date.now() - pendingG < 900) {
        const item = NAV.find((n) => n.shortcut.endsWith(e.key.toUpperCase()));
        if (item) router.push(item.href);
        pendingG = 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <div className="flex min-h-svh bg-background">
      {/* Sidebar collapse is keyboard-driven and frequent: it snaps, no animation. */}
      <aside
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r bg-sidebar md:flex",
          collapsed ? "w-[60px]" : "w-[232px]",
        )}
      >
        <div className={cn("flex h-14 items-center gap-2 px-4", collapsed && "justify-center px-0")}>
          <Link href="/overview" className="flex items-center gap-2" aria-label="SignalFlow home">
            <Logo className="size-6" />
            {!collapsed && <span className="font-heading text-xl leading-none tracking-tight">SignalFlow</span>}
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2 py-2" aria-label="Modules">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            const link = (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground",
                  active && "bg-card text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_oklch(0_0_0/0.04)]",
                  collapsed && "justify-center px-0",
                )}
              >
                <item.icon className={cn("size-4 shrink-0", active && "text-signal")} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
            return collapsed ? (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            ) : (
              link
            );
          })}
        </nav>
        <div className={cn("border-t p-3", collapsed && "px-2")}>
          {!collapsed ? (
            <div className="rounded-lg bg-signal-soft/60 p-3 text-xs leading-relaxed">
              <p className="font-medium text-foreground">Workflow</p>
              <p className="mt-1 text-muted-foreground">
                Acquire → Measure → Analyse → Experiment → Improve
              </p>
            </div>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className={cn("mt-2 w-full justify-start text-muted-foreground", collapsed && "justify-center")}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <PanelLeft />
            {!collapsed && (
              <>
                Collapse <kbd className="ml-auto font-mono text-[10px] opacity-60">⌘B</kbd>
              </>
            )}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur-md md:px-6">
          <Link href="/overview" className="md:hidden" aria-label="SignalFlow home">
            <Logo className="size-6" />
          </Link>
          <Select
            value={ws.template}
            onValueChange={(v) => isTemplateId(v) && setWorkspace({ template: v })}
          >
            <SelectTrigger size="sm" className="w-[132px] sm:w-[190px]" aria-label="Workspace template">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TEMPLATE_LIST.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            value={ws.range}
            onValueChange={(v) => v && setWorkspace({ range: v as RangeId })}
            aria-label="Date range"
          >
            {RANGES.map((r) => (
              <ToggleGroupItem key={r.id} value={r.id} className="px-2.5 font-mono text-xs">
                {r.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="hidden sm:block">
            <DataSourcePicker />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="hidden gap-2 text-muted-foreground sm:inline-flex"
              onClick={() => setCmdOpen(true)}
            >
              <CommandIcon className="size-3.5" />
              <span>Search</span>
              <kbd className="font-mono text-[10px] opacity-70">⌘K</kbd>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Toggle dark mode"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            >
              {hydrated && resolvedTheme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <UserMenu />
          </div>
        </header>
        <main className="flex-1">
          {hydrated && LIVE_PAGES.some((p) => pathname.startsWith(p)) && <LiveBanner />}
          {hydrated ? children : <ShellSkeleton />}
        </main>
        <nav className="sticky bottom-0 z-30 flex justify-around border-t bg-background/95 py-1.5 backdrop-blur md:hidden" aria-label="Modules">
          {NAV.slice(0, 5).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex size-11 items-center justify-center rounded-lg text-muted-foreground",
                pathname.startsWith(item.href) && "bg-accent text-foreground",
              )}
              aria-label={item.label}
            >
              <item.icon className="size-5" />
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-6 md:p-8" aria-busy>
      <div className="h-10 w-72 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
