"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CommandMenu } from "@/components/shell/command-menu";

type CommandCtx = { open: boolean; setOpen: (open: boolean) => void; toggle: () => void };

const Ctx = createContext<CommandCtx | null>(null);

/**
 * One command menu for the whole site: ⌘K / Ctrl+K opens it on every page,
 * the marketing site and the dashboard alike.
 */
export function CommandProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((o) => !o), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const value = useMemo(() => ({ open, setOpen, toggle }), [open, toggle]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <CommandMenu open={open} onOpenChange={setOpen} />
    </Ctx.Provider>
  );
}

export function useCommandMenu() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCommandMenu must be used inside <CommandProvider>");
  return ctx;
}
