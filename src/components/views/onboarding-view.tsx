"use client";

import { ArrowRight, Briefcase, Check, ShoppingBag, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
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
  const choice = picked ?? (hydrated ? ws.template : "ecommerce");
  const t = TEMPLATES[choice];
  const [building, setBuilding] = useState(false);

  function start() {
    if (building) return;
    setWorkspace({ template: choice, onboarded: true, name: name.trim() || ws.name });
    window.signalflow?.track("onboarding_completed", { template: choice });
    router.prefetch("/overview");
    setBuilding(true);
  }

  // While the workspace is built, the page gives way to a loading view;
  // once its steps have ticked through, the dashboard opens.
  useEffect(() => {
    if (!building) return;
    const id = window.setTimeout(() => router.push("/overview"), STEP_DELAY_MS + BUILD_STEPS.length * STEP_MS + 450);
    return () => window.clearTimeout(id);
  }, [building, router]);

  return (
    <div className="paper-grain grid min-h-svh">
      <motion.div
        inert={building}
        className="mx-auto flex min-h-svh w-full max-w-6xl flex-col px-5 py-6 [grid-area:1/1] md:px-8"
        initial={false}
        animate={building ? { opacity: 0, scale: 0.985 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
      >
        <header className="flex items-center gap-2">
          <Logo className="size-7" />
          <span className="font-heading text-2xl tracking-tight">SignalFlow</span>
          <span className="ml-3 hidden font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase sm:inline">
            Growth Measurement Platform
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
      </motion.div>
      <AnimatePresence>
        {building && <Building key="building" workspace={name.trim() || ws.name} template={choice} />}
      </AnimatePresence>
    </div>
  );
}

const STEP_MS = 420;
/** The first step ticks once the loading view has settled in. */
const STEP_DELAY_MS = 350;

const BUILD_STEPS: ((template: TemplateId) => string)[] = [
  () => "Seeding 90 days of sample data",
  (template) => `Mapping your ${TEMPLATES[template].funnel.length}-step funnel`,
  () => "Wiring the live tracker",
];

/** The loading view shown while the workspace is set up. */
function Building({ workspace, template }: { workspace: string; template: TemplateId }) {
  const step = (i: number) => STEP_DELAY_MS / 1000 + i * (STEP_MS / 1000);
  return (
    <motion.div
      className="grid min-h-svh place-items-center px-6 [grid-area:1/1]"
      initial={{ opacity: 0, filter: "blur(4px)" }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.35, delay: 0.1, ease: [0.23, 1, 0.32, 1] }}
    >
      <div className="flex w-full max-w-sm flex-col items-center text-center" role="status" aria-live="polite">
        <ThinkingOrb state="shaping" size={64} aria-label="Building" />
        <p className="mt-6 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">Building your workspace</p>
        <h2 className="mt-2 font-heading text-4xl tracking-tight text-balance">{workspace}</h2>
        <ol className="mt-8 grid w-full gap-2 text-left text-sm">
          {BUILD_STEPS.map((label, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 1 }}
              transition={{ delay: step(i), duration: 0.25 }}
              className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5"
            >
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: step(i) + 0.1, type: "spring", duration: 0.3, bounce: 0 }}
                className="grid size-5 place-items-center rounded-full bg-signal text-white"
              >
                <Check className="size-3" />
              </motion.span>
              {label(template)}
            </motion.li>
          ))}
        </ol>
      </div>
    </motion.div>
  );
}
