"use client";

import {
  AlertTriangle,
  Camera,
  CreditCard,
  Eye,
  FlaskConical,
  Globe,
  Link2,
  Mail,
  Megaphone,
  Orbit,
  Radar,
  Search,
  ShoppingCart,
  UserPlus,
  Video,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { fmtRate, funnelSteps } from "@/lib/funnel-math";
import { analyse, type Verdict } from "@/lib/stats";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

const SPRING = { type: "spring", duration: 0.5, bounce: 0 } as const;

/** Trig output differs in the last bits between server and browser; round it so hydration matches. */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Marks a card as illustrative so sample values are never read as someone's real data. */
function DemoTag() {
  return (
    <span className="rounded-md border border-dashed border-foreground/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-muted-foreground">
      SAMPLE
    </span>
  );
}

/** Runs `tick` every `ms` while the element is on screen and motion is allowed. */
function useTicker(ref: React.RefObject<Element | null>, ms: number, tick: () => void) {
  const inView = useInView(ref, { margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const tickRef = useRef(tick);
  useEffect(() => {
    tickRef.current = tick;
  });
  useEffect(() => {
    if (!inView || reduce) return;
    const id = window.setInterval(() => tickRef.current(), ms);
    return () => window.clearInterval(id);
  }, [inView, reduce, ms]);
  return { inView, reduce };
}

function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border bg-card text-left shadow-[0_1px_2px_oklch(0_0_0/0.04),0_12px_32px_-18px_oklch(0_0_0/0.25)]", className)}>
      {children}
    </div>
  );
}

function Pill({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("rounded-md border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground", className)}>
      {children}
    </span>
  );
}

/** One digit that rolls to its new value. */
function Digit({ value }: { value: number }) {
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden align-baseline leading-none">
      <span
        className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateY(${-value}em)` }}
      >
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d} className="h-[1em] text-center leading-none">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

function RollingNumber({ value }: { value: number }) {
  const text = value.toLocaleString("en-US");
  return (
    <span className="inline-flex tabular-nums" aria-label={text}>
      {text.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <Digit key={`${text.length - i}`} value={Number(ch)} />
        ) : (
          <span key={`${text.length - i}`} className="leading-none">
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Every channel, one number                                        */
/* ------------------------------------------------------------------ */

const CHANNELS: { icon: LucideIcon; name: string; color: string }[] = [
  { icon: Search, name: "Organic search", color: "var(--chart-1)" },
  { icon: Camera, name: "Social", color: "var(--signal)" },
  { icon: Megaphone, name: "Paid ads", color: "var(--chart-2)" },
  { icon: Mail, name: "Email", color: "var(--chart-3)" },
  { icon: Video, name: "Video", color: "var(--chart-4)" },
  { icon: Link2, name: "Referral", color: "var(--chart-5)" },
  { icon: Globe, name: "Direct", color: "var(--muted-foreground)" },
];

function ChannelVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const [total, setTotal] = useState(48_217);
  const [active, setActive] = useState(1);
  const step = useRef(0);
  useTicker(ref, 1500, () => {
    step.current += 1;
    // Deterministic, uneven bumps so the number reads as live traffic.
    setTotal((t) => t + 3 + ((step.current * 7) % 11));
    setActive((step.current * 3) % CHANNELS.length);
  });

  return (
    <div ref={ref} className="relative h-full w-full">
      {/* Arcs */}
      <svg viewBox="0 0 460 300" aria-hidden className="absolute inset-x-0 top-2 mx-auto aspect-[46/30] w-full max-w-[460px] text-foreground/15">
        <path d="M30 300 A200 200 0 0 1 430 300" fill="none" stroke="currentColor" strokeDasharray="3 5" />
        <path d="M90 300 A140 140 0 0 1 370 300" fill="none" stroke="currentColor" strokeDasharray="3 5" />
      </svg>
      {/* Channel nodes on the outer arc */}
      <div className="absolute inset-x-0 top-2 mx-auto aspect-[46/30] w-full max-w-[460px]">
        {CHANNELS.map((c, i) => {
          const a = Math.PI - (Math.PI * (i + 0.5)) / CHANNELS.length;
          const x = r2(50 + (200 / 460) * 100 * Math.cos(a));
          const y = r2((300 - 200 * Math.sin(a)) / 3);
          const on = i === active;
          return (
            <div key={c.name} className={cn("absolute -translate-x-1/2 -translate-y-1/2", (i === 0 || i === CHANNELS.length - 1) && "max-sm:hidden")} style={{ left: `${x}%`, top: `${y}%` }}>
              <motion.div
                animate={{ scale: on ? 1.12 : 1 }}
                transition={SPRING}
                className={cn(
                  "relative grid size-9 place-items-center rounded-full border bg-card shadow-sm",
                  on ? "border-foreground/30 text-foreground" : "text-muted-foreground",
                )}
              >
                <c.icon className="size-4" />
                {on ? (
                  <motion.span
                    key={total}
                    initial={{ opacity: 0.6, scale: 1 }}
                    animate={{ opacity: 0, scale: 1.9 }}
                    transition={{ duration: 1.1, ease: "easeOut" }}
                    className="absolute inset-0 rounded-full border-2"
                    style={{ borderColor: c.color }}
                  />
                ) : null}
              </motion.div>
            </div>
          );
        })}
      </div>

      {/* Total card */}
      <Panel className="absolute bottom-0 left-1/2 w-[248px] -translate-x-1/2 translate-y-6 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium">Visitors this month</span>
          <Pill>7 channels</Pill>
        </div>
        <div className="mt-3 flex items-end justify-between">
          <span className="text-[28px] font-medium tracking-tight">
            <RollingNumber value={total} />
          </span>
          <span className="mb-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
            +12.4%
          </span>
        </div>
        <div className="mt-3 flex gap-1">
          {CHANNELS.map((c, i) => (
            <motion.span
              key={c.name}
              className="h-1.5 rounded-full"
              animate={{ opacity: i === active ? 1 : 0.35 }}
              style={{ background: c.color, flexGrow: [5, 4, 3, 2, 1.5, 1, 1.2][i] }}
            />
          ))}
        </div>
        <div className="mt-3 space-y-1.5 text-[11px]">
          <div className="flex justify-between border-b border-dashed pb-1.5">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: "var(--chart-1)" }} /> Organic search
            </span>
            <span className="font-mono">18,204</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-signal" /> Social
            </span>
            <span className="font-mono">11,872</span>
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. The leak, found for you                                          */
/* ------------------------------------------------------------------ */

// Illustrative counts. Every rate, loss and the leak itself are derived from
// these in code (see lib/funnel-math), never typed in by hand.
const STAGES_DEMO = [
  { name: "Landing", count: 1906 },
  { name: "Product", count: 1123 },
  { name: "Cart", count: 300 },
  { name: "Checkout", count: 170 },
  { name: "Purchase", count: 101 },
];
const FUNNEL_DEMO = funnelSteps(STAGES_DEMO);
const GATES_DEMO = FUNNEL_DEMO.steps;
const LEAK = FUNNEL_DEMO.biggestLeak;
const fmtN = (n: number | null) => (n == null ? "—" : n.toLocaleString("en-US"));

function LeakVisual() {
  const ref = useRef<HTMLDivElement>(null);
  // 0..3 = scanning that row; 4..7 = holding on the leak.
  const [phase, setPhase] = useState(LEAK);
  const { reduce } = useTicker(ref, 650, () => setPhase((p) => (p + 1) % 8));
  const scanning = !reduce && phase < GATES_DEMO.length;
  const row = scanning ? phase : LEAK;
  const found = !scanning;
  const leak = GATES_DEMO[LEAK];

  return (
    <div ref={ref} className="relative flex h-full w-full items-start justify-center pt-4">
      <Panel className="w-[320px] overflow-hidden">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="flex items-center gap-2 text-[12px] font-medium">
            <span className="grid size-5 place-items-center rounded-full bg-signal/15 text-signal">
              <Radar className="size-3" />
            </span>
            Store funnel
          </span>
          <span className="flex items-center gap-2">
            <motion.span
              aria-hidden
              className="size-3 rounded-full border-[1.5px] border-foreground/20 border-t-foreground/60"
              animate={scanning ? { rotate: 360 } : { rotate: 0, opacity: 0 }}
              transition={scanning ? { repeat: Infinity, duration: 0.8, ease: "linear" } : { duration: 0.2 }}
            />
            <DemoTag />
          </span>
        </div>
        <div className="flex items-center justify-between px-4 pt-2 font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
          <span>Step · sessions</span>
          <span>Step rate · lost</span>
        </div>
        <div className="relative p-1.5">
          {GATES_DEMO.map((g, i) => {
            const on = i === row;
            const isLeak = i === LEAK;
            return (
              <div key={g.from} className="relative flex items-center gap-3 rounded-lg px-2.5 py-2">
                {on ? (
                  <motion.div
                    layoutId="leak-highlight"
                    transition={SPRING}
                    className={cn(
                      "absolute inset-0 rounded-lg border",
                      found ? "border-signal/40 bg-signal/[0.06]" : "border-foreground/10 bg-muted/50",
                    )}
                  />
                ) : null}
                <span className="relative grid size-7 shrink-0 place-items-center rounded-full border bg-card font-mono text-[10px] text-muted-foreground">
                  {i + 1}
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium">
                    {g.from} → {g.to}
                  </span>
                  <span className="block font-mono text-[10px] text-muted-foreground">
                    {fmtN(g.fromCount)} → {fmtN(g.toCount)}
                  </span>
                </span>
                <span className={cn("relative font-mono text-[12px]", found && isLeak && "text-signal")}>{fmtRate(g.rate)}</span>
                <span className="relative w-[46px] text-right">
                  {found && isLeak ? (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={SPRING}
                      className="inline-block rounded bg-signal px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white"
                    >
                      LEAK
                    </motion.span>
                  ) : (
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">−{fmtN(g.lost)}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </Panel>

      <AnimatePresence>
        {found && leak ? (
          <motion.div
            key="callout"
            initial={{ opacity: 0, x: -8, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -6, scale: 0.98 }}
            transition={SPRING}
            className="absolute top-[140px] right-1 sm:right-2 lg:right-4"
          >
            <Panel className="w-[150px] p-2.5">
              <p className="text-[10px] text-muted-foreground">Most sessions lost</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[18px] font-medium tracking-tight">
                <ShoppingCart className="size-3.5 text-signal" /> {fmtN(leak.lost)}
              </p>
              <p className="font-mono text-[10px] text-muted-foreground">
                of {fmtN(leak.fromCount)} at {leak.from.toLowerCase()}
              </p>
            </Panel>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Experiments with the math done                                   */
/* ------------------------------------------------------------------ */

// Illustrative tests. The verdict, interval and p-value come from the same
// two-proportion z-test the Experiments page uses (lib/stats), so the card
// can say "Inconclusive" or "Needs more data" as readily as "Winner".
const TESTS_DEMO = [
  { name: "Checkout button", metric: "Purchase", a: { visitors: 4820, conversions: 386 }, b: { visitors: 4790, conversions: 445 } },
  { name: "Product photos", metric: "Add to cart", a: { visitors: 6000, conversions: 2400 }, b: { visitors: 6000, conversions: 2460 } },
  { name: "Free-shipping bar", metric: "Purchase", a: { visitors: 1200, conversions: 96 }, b: { visitors: 1190, conversions: 109 } },
].map((t) => ({ ...t, r: analyse({ name: "Control", ...t.a }, { name: "Variant", ...t.b }) }));

const VERDICT_LABEL: Record<Verdict, string> = {
  winner: "Variant wins",
  loser: "Variant loses",
  inconclusive: "Inconclusive",
  "needs-data": "Needs more data",
};

const pct1 = (v: number) => `${(v * 100).toFixed(1)}%`;
const pts = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(2)}`;
const pFmt = (p: number) => (p < 0.001 ? "< 0.001" : p.toFixed(3));

function ExperimentVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const [v, setV] = useState(0);
  useTicker(ref, 3400, () => setV((x) => (x + 1) % TESTS_DEMO.length));
  const t = TESTS_DEMO[v];
  const { r } = t;
  const sig = r.verdict === "winner" || r.verdict === "loser";

  return (
    <div ref={ref} className="flex h-full w-full items-start justify-center pt-4">
      <Panel className="w-[262px] p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[12px] font-medium">
            <FlaskConical className="size-3.5 text-signal" /> {t.name}
          </span>
          <DemoTag />
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={t.name}
            initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
            transition={SPRING}
          >
            <table className="mt-3 w-full font-mono text-[10px] tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="pb-1 text-left font-normal" />
                  <th className="pb-1 text-right font-normal">Visitors</th>
                  <th className="pb-1 text-right font-normal">{t.metric === "Purchase" ? "Orders" : "Carts"}</th>
                  <th className="pb-1 text-right font-normal">Rate</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Control", t.a, r.rateA],
                    ["Variant", t.b, r.rateB],
                  ] as const
                ).map(([label, x, rate]) => (
                  <tr key={label} className="border-t border-dashed">
                    <td className="py-1 text-left font-sans text-[11px]">{label}</td>
                    <td className="py-1 text-right">{x.visitors.toLocaleString("en-US")}</td>
                    <td className="py-1 text-right">{x.conversions.toLocaleString("en-US")}</td>
                    <td className="py-1 text-right">{pct1(rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t pt-2 font-mono text-[10px] tabular-nums">
              <dt className="text-muted-foreground">Abs. diff</dt>
              <dd className="text-right">{pts(r.rateB - r.rateA)} pts</dd>
              <dt className="text-muted-foreground">Rel. lift</dt>
              <dd className="text-right">{r.lift >= 0 ? "+" : "−"}{Math.abs(r.lift * 100).toFixed(1)}%</dd>
              <dt className="text-muted-foreground">95% CI</dt>
              <dd className="text-right">[{pts(r.ci[0])}, {pts(r.ci[1])}]</dd>
              <dt className="text-muted-foreground">p-value</dt>
              <dd className="text-right">{pFmt(r.pValue)}</dd>
              <dt className="text-muted-foreground">Sample</dt>
              <dd className="text-right">{Math.round(r.progress * 100)}% of needed</dd>
            </dl>
            <p
              className={cn(
                "mt-2.5 rounded-md border px-2 py-1 text-center font-mono text-[10px] font-semibold tracking-wide uppercase",
                sig
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-foreground/15 bg-muted/60 text-muted-foreground",
              )}
            >
              {VERDICT_LABEL[r.verdict]}
            </p>
          </motion.div>
        </AnimatePresence>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Activity in plain English                                        */
/* ------------------------------------------------------------------ */

const EVENTS: { icon: LucideIcon; title: string; source: string; value: string; tone?: "up" | "down" }[] = [
  { icon: CreditCard, title: "Purchase · 2 items", source: "social · summer_drop", value: "+$84.00", tone: "up" },
  { icon: UserPlus, title: "Signed up", source: "email · june_newsletter", value: "new user" },
  { icon: ShoppingCart, title: "Added to cart", source: "organic · google", value: "$42.00" },
  { icon: Eye, title: "Viewed /pricing", source: "direct · mobile", value: "38s" },
  { icon: CreditCard, title: "Purchase · 1 item", source: "paid · spring_ads", value: "+$29.00", tone: "up" },
  { icon: Eye, title: "Left at checkout", source: "referral · blog", value: "−$61.00", tone: "down" },
];

function ActivityVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const [head, setHead] = useState(0);
  useTicker(ref, 2200, () => setHead((h) => h + 1));
  const rows = [0, 1, 2, 3].map((k) => {
    const n = head - k;
    return { n, e: EVENTS[((n % EVENTS.length) + EVENTS.length) % EVENTS.length], age: k === 0 ? "now" : `${k * 2}m` };
  });

  return (
    <div ref={ref} className="flex h-full w-full items-start justify-center pt-4">
      <Panel className="w-[250px] overflow-hidden">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="flex items-center gap-2 text-[12px] font-medium">
            <ScrollText className="size-3.5 text-muted-foreground" /> Activity
          </span>
          <DemoTag />
        </div>
        <div className="h-[208px] overflow-hidden px-1.5 py-1">
          <AnimatePresence initial={false} mode="popLayout">
            {rows.map(({ n, e, age }) => (
              <motion.div
                key={n}
                layout
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={SPRING}
                className="flex items-center gap-2.5 border-b border-dashed px-1.5 py-2 last:border-b-0"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-background">
                  <e.icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] font-medium">{e.title}</span>
                  <span className="block truncate font-mono text-[9.5px] text-muted-foreground">{e.source}</span>
                </span>
                <span className="text-right">
                  <span
                    className={cn(
                      "block font-mono text-[10.5px]",
                      e.tone === "up" && "text-emerald-600 dark:text-emerald-400",
                      e.tone === "down" && "text-signal",
                    )}
                  >
                    {e.value}
                  </span>
                  <span className="block font-mono text-[9.5px] text-muted-foreground">{age}</span>
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Alerts before it costs you                                       */
/* ------------------------------------------------------------------ */

const TICKS = 31;
const RISK = 0.74;

function AlertVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const [animated, setShown] = useState(0);
  const shown = reduce ? RISK : animated;

  useEffect(() => {
    if (!inView || reduce) return;
    let raf = 0;
    const start = performance.now();
    const loop = (t: number) => {
      const k = Math.min(1, (t - start) / 1400);
      setShown(RISK * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce]);

  const lit = Math.round(shown * (TICKS - 1));
  const danger = Math.round(0.6 * (TICKS - 1));

  return (
    <div ref={ref} className="flex h-full w-full flex-col items-center pt-2">
      <div className="relative h-[130px] w-[240px]">
        <svg viewBox="0 0 240 130" aria-hidden className="absolute inset-0">
          {Array.from({ length: TICKS }, (_, i) => {
            const a = Math.PI - (Math.PI * i) / (TICKS - 1);
            const r1 = 100;
            const inner = i % 5 === 0 ? 84 : 89;
            const on = i <= lit;
            return (
              <line
                key={i}
                x1={r2(120 + r1 * Math.cos(a))}
                y1={r2(120 - r1 * Math.sin(a))}
                x2={r2(120 + inner * Math.cos(a))}
                y2={r2(120 - inner * Math.sin(a))}
                strokeWidth={i % 5 === 0 ? 2 : 1.5}
                strokeLinecap="round"
                stroke={on ? (i >= danger ? "var(--signal)" : "color-mix(in oklch, var(--signal) 45%, transparent)") : "color-mix(in oklch, var(--foreground) 14%, transparent)"}
                style={{ transition: "stroke 120ms" }}
              />
            );
          })}
        </svg>
        <span className="absolute top-[2px] left-1/2 -translate-x-1/2 font-mono text-[9px] text-signal">0.60</span>
        <div className="absolute inset-x-0 top-[52px] text-center">
          <p className="text-[38px] leading-none font-medium tracking-tight text-signal tabular-nums">{shown.toFixed(2)}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">Churn risk</p>
        </div>
        <span className="absolute bottom-0 left-[14px] font-mono text-[9px] text-muted-foreground">0.0</span>
        <span className="absolute right-[14px] bottom-0 font-mono text-[9px] text-muted-foreground">1.0</span>
      </div>

      <Panel className="mt-3 w-[250px] p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[12px] font-medium">
            <span className="grid size-5 place-items-center rounded-full bg-foreground text-[9px] text-background">N</span>
            Northwind Co
          </span>
          <motion.span
            initial={false}
            animate={{ opacity: shown >= 0.6 ? 1 : 0.3 }}
            className="flex items-center gap-1 rounded border border-signal/30 bg-signal/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-signal"
          >
            <AlertTriangle className="size-2.5" /> AT RISK
          </motion.span>
        </div>
        <div className="mt-3 grid grid-cols-2 divide-x divide-dashed text-[10px]">
          <div className="pr-3">
            <p className="text-muted-foreground">Monthly revenue</p>
            <p className="mt-1 font-mono text-[12px]">$1,240.00</p>
          </div>
          <div className="pl-3">
            <p className="text-muted-foreground">Usage, 30 days</p>
            <p className="mt-1 font-mono text-[12px] text-signal">−42%</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Grid                                                                */
/* ------------------------------------------------------------------ */

type Cell = { icon: LucideIcon; title: string; body: string; Visual: () => React.ReactNode };

const TOP: Cell[] = [
  { icon: Orbit, title: "Every channel, one number", body: "Website, social, ads and email, counted into a single total.", Visual: ChannelVisual },
  { icon: Radar, title: "The leak, found for you", body: "Each step rate worked out from stage counts, the costliest gate flagged first.", Visual: LeakVisual },
];
const BOTTOM: Cell[] = [
  { icon: FlaskConical, title: "Experiments with the math done", body: "Control vs variant with interval, p-value and sample check. Inconclusive is an answer too.", Visual: ExperimentVisual },
  { icon: ScrollText, title: "Activity in plain English", body: "Every event decoded, with its source and value attached.", Visual: ActivityVisual },
  { icon: AlertTriangle, title: "Alerts before it costs you", body: "Churn risk scored on the customers you actually have.", Visual: AlertVisual },
];

function BentoCell({ cell, tall, className }: { cell: Cell; tall?: boolean; className?: string }) {
  const { icon: Icon, title, body, Visual } = cell;
  return (
    <div className={cn("relative flex flex-col px-6 pt-8 pb-8", className)}>
      <div
        className={cn(
          "relative overflow-hidden [mask-image:linear-gradient(to_bottom,#000_78%,transparent)]",
          tall ? "h-[300px]" : "h-[290px]",
        )}
      >
        <Visual />
      </div>
      <div className="mt-6">
        <h3 className="flex items-center gap-2 text-[17px] font-medium tracking-tight">
          <Icon className="size-4 text-signal" /> {title}
        </h3>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{body}</p>
      </div>
    </div>
  );
}

/** Dot where dashed grid lines meet. */
function Node({ className }: { className?: string }) {
  return <span aria-hidden className={cn("absolute size-[7px] rounded-full border border-foreground/25 bg-background", className)} />;
}

const LINE = "border-dashed border-foreground/15";

export function FeatureBento() {
  return (
    <div className="relative">
      <div className={cn("relative grid md:grid-cols-2 border-t", LINE)}>
        <Node className="-top-[4px] -left-[4px]" />
        <Node className="-top-[4px] -right-[4px]" />
        <Node className="-top-[4px] left-1/2 -translate-x-1/2 max-md:hidden" />
        {TOP.map((c, i) => (
          <BentoCell key={c.title} cell={c} tall className={cn(i > 0 && "md:border-l max-md:border-t", LINE)} />
        ))}
      </div>
      <div className={cn("relative grid border-y md:grid-cols-3", LINE)}>
        <Node className="-top-[4px] -left-[4px]" />
        <Node className="-top-[4px] -right-[4px]" />
        <Node className="-top-[4px] left-1/3 -translate-x-1/2 max-md:hidden" />
        <Node className="-top-[4px] left-2/3 -translate-x-1/2 max-md:hidden" />
        <Node className="-bottom-[4px] -left-[4px]" />
        <Node className="-bottom-[4px] -right-[4px]" />
        {BOTTOM.map((c, i) => (
          <BentoCell key={c.title} cell={c} className={cn(i > 0 && "md:border-l max-md:border-t", LINE)} />
        ))}
      </div>
    </div>
  );
}
