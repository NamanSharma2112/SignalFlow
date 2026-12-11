"use client";

import { ArrowRight, Briefcase, ShoppingBag, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setWorkspace, useHydrated, useWorkspace } from "@/lib/store";
import { TEMPLATE_LIST, TEMPLATES, type TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";

const ICONS: Record<TemplateId, typeof Briefcase> = {
  business: Briefcase,
  ecommerce: ShoppingBag,
  creator: Sparkles,
};

export function OnboardingView() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const router = useRouter();
  const [picked, setPicked] = useState<TemplateId | null>(null);
  const [name, setName] = useState("");
  const choice = picked ?? (hydrated && ws.onboarded ? ws.template : "ecommerce");
  const t = TEMPLATES[choice];

  function start() {
    setWorkspace({ template: choice, onboarded: true, name: name.trim() || ws.name });
    window.signalflow?.track("onboarding_completed", { template: choice });
    router.push("/overview");
  }

  return (
    <div className="paper-grain min-h-svh">
      <div className="mx-auto flex min-h-svh max-w-6xl flex-col px-5 py-6 md:px-8">
        <header className="flex items-center gap-2">
          <Logo className="size-7" />
          <span className="font-heading text-2xl tracking-tight">SignalFlow</span>
          <span className="ml-3 hidden font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase sm:inline">
            Growth Intelligence Studio
          </span>
          {hydrated && ws.onboarded && (
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => router.push("/overview")}>
              Back to dashboard
            </Button>
          )}
        </header>

        <main className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-16">
          <section>
            <p className="font-mono text-[11px] tracking-[0.14em] text-signal uppercase">Acquire · Measure · Analyse · Experiment · Improve</p>
            <h1 className="mt-5 font-heading text-6xl leading-[0.95] tracking-tight text-balance md:text-7xl">
              Understand your audience. Find <em>growth</em>. Run better experiments.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">
              One workspace that connects what your audience does — on your website and on social — with the funnel it
              moves through and the experiments that move it.
            </p>

            <div className="mt-10">
              <p className="mb-3 text-sm font-medium">What are you growing?</p>
              <div role="radiogroup" aria-label="Business type" className="grid gap-2 sm:grid-cols-3">
                {TEMPLATE_LIST.map((tpl) => {
                  const Icon = ICONS[tpl.id];
                  const active = choice === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPicked(tpl.id)}
                      className={cn(
                        "relative flex flex-col items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors duration-150",
                        !active && "hover:border-foreground/20",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="onboarding-choice"
                          className="pointer-events-none absolute -inset-px border-2 border-foreground"
                          style={{ borderRadius: 12 }}
                          transition={{ type: "spring", duration: 0.35, bounce: 0 }}
                        />
                      )}
                      <Icon className={cn("size-5", active ? "text-signal" : "text-muted-foreground")} />
                      <span>
                        <span className="block text-sm font-medium">{tpl.label}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{tpl.short}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="grid flex-1 gap-1.5">
                  <Label htmlFor="ws-name" className="text-xs text-muted-foreground">
                    Workspace name (optional)
                  </Label>
                  <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Northwind Studio" className="h-10 bg-card" />
                </div>
                <Button size="lg" className="h-10 px-5" onClick={start}>
                  Open my dashboard <ArrowRight data-icon="inline-end" />
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Starts with clearly labelled sample data. Add the tracker to see your own events.
              </p>
            </div>
          </section>

          {/* Preview of the selected template's funnel. Crossfades so the card reads as one surface. */}
          <section aria-label={`${t.label} funnel preview`} className="relative rounded-2xl border bg-card p-6 shadow-[0_24px_60px_-30px_oklch(0_0_0/0.25)] md:p-8">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(2px)", transition: { duration: 0.12 } }}
                transition={{ type: "spring", duration: 0.35, bounce: 0 }}
              >
                <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{t.audience}</p>
                <h2 className="mt-3 font-heading text-3xl leading-tight tracking-tight text-balance">“{t.question}”</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t.description}</p>
                <ol className="mt-8 space-y-2.5">
                  {t.funnel.map((s, i) => {
                    const width = 100 * Math.pow(0.78, i);
                    return (
                      <li key={s.id} className="flex items-center gap-3">
                        <span className="w-5 font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                        <div className="flex-1">
                          <div
                            className="flex h-10 items-center justify-between rounded-lg px-3 text-[13px]"
                            style={{
                              width: `${width}%`,
                              background: `color-mix(in oklch, var(--chart-1) ${70 - i * 13}%, var(--card))`,
                              color: i < 2 ? "white" : "var(--foreground)",
                            }}
                          >
                            <span className="truncate">{s.label}</span>
                            <span className="hidden font-mono text-[10px] opacity-80 sm:inline">{s.event}</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                <div className="mt-8 grid grid-cols-3 gap-3 border-t pt-5">
                  {t.kpis.slice(0, 3).map((k) => (
                    <div key={k.id}>
                      <p className="text-xs text-muted-foreground">{k.label}</p>
                      <p className="mt-1 text-[11px] leading-snug text-muted-foreground/80">{k.hint}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </section>
        </main>
      </div>
    </div>
  );
}
