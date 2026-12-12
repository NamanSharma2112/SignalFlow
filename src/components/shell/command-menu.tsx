"use client";

import { CalendarRange, Moon, Shapes, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { RANGES } from "@/lib/data";
import { setWorkspace } from "@/lib/store";
import { TEMPLATE_LIST } from "@/lib/templates";
import { SITE_PAGES } from "@/components/site/pages";
import { NAV } from "./nav";

/**
 * Opened with ⌘K many times a day, so it has no open/close animation:
 * it must feel instant (animations.dev: never animate keyboard-initiated actions).
 */
export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const run = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command menu"
      description="Jump to a page or module, or change the workspace"
      className="data-open:animate-none data-closed:animate-none sm:max-w-lg"
    >
      <CommandInput placeholder="Search pages, modules, templates…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Dashboard">
          {NAV.map((n) => (
            <CommandItem key={n.href} value={`${n.label} ${n.description}`} onSelect={() => run(() => router.push(n.href))}>
              <n.icon />
              {n.label}
              <CommandShortcut>{n.shortcut}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Site">
          {SITE_PAGES.map((p) => (
            <CommandItem key={p.href} value={`site ${p.label} ${p.description}`} onSelect={() => run(() => router.push(p.href))}>
              <p.icon />
              {p.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Workspace template">
          {TEMPLATE_LIST.map((t) => (
            <CommandItem key={t.id} value={`template ${t.label} ${t.short}`} onSelect={() => run(() => setWorkspace({ template: t.id }))}>
              <Shapes />
              Switch to {t.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Date range">
          {RANGES.map((r) => (
            <CommandItem key={r.id} value={`range last ${r.days} days`} onSelect={() => run(() => setWorkspace({ range: r.id }))}>
              <CalendarRange />
              Last {r.days} days
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem value="new experiment hypothesis" onSelect={() => run(() => router.push("/experiments?new=1"))}>
            <Sparkles />
            New experiment
          </CommandItem>
          <CommandItem value="toggle theme dark light" onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}>
            <Moon />
            Toggle dark mode
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
