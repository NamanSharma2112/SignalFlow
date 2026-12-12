"use client";

import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CommandProvider } from "@/components/command/command-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {/* reducedMotion="user": under prefers-reduced-motion, Motion keeps opacity/colour and drops movement. */}
      <MotionConfig reducedMotion="user" transition={{ type: "spring", duration: 0.3, bounce: 0 }}>
        <TooltipProvider delayDuration={300}>
          <CommandProvider>
            {children}
            <Toaster position="bottom-right" />
          </CommandProvider>
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
