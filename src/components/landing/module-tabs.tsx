"use client";

import { ArrowUpRight, Check, FlaskConical, Filter, LayoutDashboard, Lightbulb, Megaphone, Radio } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MODULES = [
  {
    id: "overview",
    tab: "Overview",
    sub: "Pulse",
    icon: LayoutDashboard,
    title: "See how you are growing, at a glance",
    body: "The KPIs that matter for your kind of business, each one driving the main trend against the period before.",
    points: ["KPI cards that switch the main chart", "Channel mix, funnel snapshot and live events", "A year of daily activity as a heatmap"],
    image: "/landing/overview.png",
    href: "/overview",
  },
  {
    id: "funnels",
    tab: "Funnels",
    sub: "Drop-off",
    icon: Filter,
    title: "Find the stage where people leave",
    body: "Every stage against its benchmark, with conversion by channel, so a leak has a name and a size.",
    points: ["Business, store and creator funnels", "Stage-by-stage benchmarks", "Conversion by channel at every step"],
    image: "/landing/funnels.png",
    href: "/funnels",
  },
  {
    id: "social",
    tab: "Social",
    sub: "Content",
    icon: Radio,
    title: "Learn which content grows the audience",
    body: "Bring any platform's export into the same workspace as your site and compare formats by what they drove.",
    points: ["CSV import from any platform", "Engagement against profile visits", "Top posts ranked by results"],
    image: "/landing/social.png",
    href: "/social",
  },
  {
    id: "campaigns",
    tab: "Campaigns",
    sub: "UTMs",
    icon: Megaphone,
    title: "Know which channels bring results",
    body: "Tagged links, clicks and results side by side, and where each channel's traffic ends up.",
    points: ["UTM builder with one-click copy", "Channel → campaign → result flow", "Spend and cost per result"],
    image: "/landing/campaigns.png",
    href: "/campaigns",
  },
  {
    id: "experiments",
    tab: "Experiments",
    sub: "A/B tests",
    icon: FlaskConical,
    title: "Run tests you can actually call",
    body: "Write the hypothesis, track both variants and get an honest verdict, including “not enough data yet”.",
    points: ["Hypothesis, variants and a primary metric", "Two-proportion z-test with a 95% interval", "Sample size before you start"],
    image: "/landing/experiments.png",
    href: "/experiments",
  },
  {
    id: "insights",
    tab: "Recommendations",
    sub: "Next steps",
    icon: Lightbulb,
    title: "Get the next thing to do, explained",
    body: "Plain-language rules over your funnel, channels and tests, each one a click away from an experiment.",
    points: ["Leaks measured against benchmarks", "Leaky and hidden-gem channels", "Turn any insight into a test"],
    image: "/landing/insights.png",
    href: "/insights",
  },
] as const;

export function ModuleTabs() {
  const [active, setActive] = useState<(typeof MODULES)[number]["id"]>("overview");
  const m = MODULES.find((x) => x.id === active)!;
  return (
    <div className="relative">
      <div role="tablist" aria-label="Modules" className="grid grid-cols-3 border-y border-dashed border-foreground/15 md:grid-cols-6">
        {MODULES.map((mod, i) => {
          const on = mod.id === active;
          return (
            <button
              key={mod.id}
              role="tab"
              id={`tab-${mod.id}`}
              aria-selected={on}
              aria-controls="module-panel"
              onClick={() => setActive(mod.id)}
              className={cn(
                "relative px-2 py-3 text-center transition-colors duration-150",
                i > 0 && "md:border-l md:border-dashed md:border-foreground/15",
                i % 3 !== 0 && "max-md:border-l max-md:border-dashed max-md:border-foreground/15",
                i >= 3 && "max-md:border-t max-md:border-dashed max-md:border-foreground/15",
                on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="block text-sm font-medium">{mod.tab}</span>
              <span className="block text-[11px] text-muted-foreground">{mod.sub}</span>
              {on && <motion.span layoutId="module-underline" className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-signal" transition={{ type: "spring", duration: 0.35, bounce: 0 }} />}
            </button>
          );
        })}
      </div>

      <div id="module-panel" role="tabpanel" aria-labelledby={`tab-${m.id}`} className="relative min-h-[460px]">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-[42.5%] hidden border-l border-dashed border-foreground/15 md:block" />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={m.id}
            className="grid md:grid-cols-[0.85fr_1.15fr]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            <motion.div
              className="flex flex-col justify-center px-6 py-10 md:px-10"
              initial={{ y: 8, filter: "blur(2px)" }}
              animate={{ y: 0, filter: "blur(0px)" }}
              transition={{ type: "spring", duration: 0.35, bounce: 0 }}
            >
              <span className="inline-flex w-fit items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs">
                <m.icon className="size-3.5 text-signal" /> {m.tab}
              </span>
              <h3 className="mt-5 font-heading text-4xl leading-[1.05] tracking-tight text-balance">{m.title}</h3>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{m.body}</p>
              <ul className="mt-6 space-y-2.5">
                {m.points.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 text-sm">
                    <span className="grid size-[18px] place-items-center rounded border bg-card">
                      <Check className="size-3 text-signal" />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <Button asChild variant="outline" size="sm" className="mt-8 w-fit">
                <Link href={m.href}>
                  Open {m.tab.toLowerCase()} <ArrowUpRight data-icon="inline-end" />
                </Link>
              </Button>
            </motion.div>
            <motion.div
              className="relative flex items-center justify-center overflow-hidden px-6 pb-10 md:p-10"
              initial={{ y: 10, scale: 0.985 }}
              animate={{ y: 0, scale: 1 }}
              transition={{ type: "spring", duration: 0.45, bounce: 0 }}
            >
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle,color-mix(in_oklch,var(--foreground)_9%,transparent)_1px,transparent_1.2px)] [background-size:14px_14px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,#000_30%,transparent_100%)]" />
              <div className="relative w-full max-w-[560px]">
                <div aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rounded-lg border bg-card/60" />
                <div className="relative overflow-hidden rounded-lg border bg-card shadow-[0_24px_60px_-30px_oklch(0_0_0/0.35)]">
                  <Image src={m.image} alt={`${m.tab} module screenshot`} width={1440} height={900} sizes="(min-width: 768px) 560px, 100vw" className="h-auto w-full" />
                </div>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
