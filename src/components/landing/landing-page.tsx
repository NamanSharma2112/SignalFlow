import { Activity, ArrowRight, BarChart3, FileUp, Link2, Sparkles} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { LeakBenchFigure } from "@/components/figures/leak-bench/figure";
import { BIGGEST, CONVERTED, GATES, pct, per100 } from "@/components/figures/leak-bench/model";
import { Button } from "@/components/ui/button";
import { BlueprintComposer } from "./blueprint-composer";
import { FeatureBento } from "./feature-bento";
import { Rule, SectionHead } from "./frame";
import { ModuleTabs } from "./module-tabs";
import { Reveal } from "./reveal";
import { TrackerSnippet } from "./tracker-snippet";

const WORKS_WITH = [
  { icon: Activity, name: "Your website", note: "sf.js tracker" },
  { icon: FileUp, name: "Any social platform", note: "CSV export" },
  { icon: Link2, name: "Ads & email", note: "UTM-tagged links" },
  { icon: BarChart3, name: "Google Analytics 4", note: "Data API" },
  { icon: Sparkles, name: "Your next test", note: "A/B experiments" },
];

const MATH = [
  {
    k: "Drop rate",
    f: "1 − continue rate",
    body: `How steep one gate is. ${GATES[2].to} drops ${pct(GATES[2].drop)} of the people who reach it.`,
  },
  {
    k: "Lost per 100",
    f: "reach × drop rate",
    body: `How many people a gate costs you. ${BIGGEST.to} costs ${per100(BIGGEST.lost)} of every 100 visitors.`,
  },
  {
    k: "Conversion",
    f: "∏ continue rates",
    body: `Every rate multiplied through: ${per100(CONVERTED)} of 100 buy. Fixing an early gate moves the most people.`,
  },
];

/** Home page sections. The navbar, page frame and footer come from app/(site)/layout.tsx. */
export function LandingPage() {
  return (
    <>

    {/* Hero */}
    <section className="relative px-4 pt-20 pb-16 text-center md:pt-28">
      <Reveal>
        <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
          <span className="size-1.5 rounded-full bg-signal" /> Growth Measurement &amp; Intelligence Platform
        </span>
      </Reveal>
      <h1 className="mx-auto mt-7 max-w-4xl font-heading text-[56px] leading-[0.95] tracking-tight text-balance sm:text-7xl md:text-[88px]">
        Measure growth, <em className="text-signal">end to end.</em>
      </h1>
      <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">
        Instrument your website. Understand your acquisition. Find funnel drop-offs. Validate experiments.
      </p>
      <ul className="mx-auto mt-5 flex max-w-xl flex-wrap justify-center gap-2 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
        {["Web analytics", "Event tracking", "Funnel analysis", "Experimentation"].map((c) => (
          <li key={c} className="rounded-full border border-dashed border-foreground/20 px-2.5 py-1">
            {c}
          </li>
        ))}
      </ul>
      <div className="mt-12 px-1">
        <BlueprintComposer />
      </div>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg" className="rounded-full px-5">
          <Link href="/funnels">
            Explore the ecommerce demo <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-full bg-card px-5">
          <Link href="/lab">Inspect tracking events</Link>
        </Button>
        <Button asChild size="lg" variant="ghost" className="rounded-full px-5">
          <Link href="/overview">Growth dashboard</Link>
        </Button>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Demo workspace uses a <span className="font-medium text-foreground">synthetic dataset</span> · connect your site or GA4 to see your own ·{" "}
        <Link href="/case-study/ecommerce-measurement" className="underline underline-offset-2">
          read the case study
        </Link>
      </p>
    </section>

    {/* Product frame */}
    <section id="product" className="relative scroll-mt-20">
      <Rule />
      <Reveal className="relative p-3 md:p-4">
        <div className="relative overflow-hidden rounded-xl bg-[radial-gradient(120%_90%_at_10%_0%,color-mix(in_oklch,var(--signal)_22%,transparent),transparent_55%),radial-gradient(90%_80%_at_100%_100%,color-mix(in_oklch,var(--chart-4)_20%,transparent),transparent_60%),linear-gradient(180deg,color-mix(in_oklch,var(--foreground)_6%,var(--background)),var(--background))] px-4 pt-6 md:px-14 md:pt-12">
          <div className="overflow-hidden rounded-t-lg border border-b-0 bg-card shadow-[0_40px_80px_-40px_oklch(0_0_0/0.45)]">
            <Image src="/landing/overview.png" alt="SignalFlow growth overview with KPI cards, trend chart, channel mix and live events" width={1440} height={900} loading="eager" fetchPriority="high" sizes="(min-width: 1152px) 1000px, 100vw" className="h-auto w-full" />
          </div>
        </div>
      </Reveal>
      <Rule />
    </section>

    {/* Works with */}
    <section className="relative py-12">
      <p className="text-center text-sm text-muted-foreground">One workspace for everything that moves your growth</p>
      <div className="relative mt-6">
        <Rule />
        <div className="grid grid-cols-2 md:grid-cols-5">
          {WORKS_WITH.map((w, i) => (
            <div key={w.name} className={`flex items-center gap-3 px-5 py-5 ${i > 0 ? "md:border-l md:border-dashed md:border-foreground/15" : ""} ${i % 2 ? "max-md:border-l max-md:border-dashed max-md:border-foreground/15" : ""}`}>
              <w.icon className="size-5 shrink-0 text-signal" />
              <span>
                <span className="block text-[15px] font-medium leading-tight">{w.name}</span>
                <span className="block text-xs text-muted-foreground">{w.note}</span>
              </span>
            </div>
          ))}
        </div>
        <Rule />
      </div>
    </section>

    {/* Feature bento */}
    <section id="features" className="relative scroll-mt-20 pt-16">
      <Reveal>
        <SectionHead pill="Features" title={<>The whole growth loop, <em className="text-signal">in one place</em>.</>}>
          Explore growth analytics using a sample workspace, or connect your website and analytics data to understand your own funnel. The cards below use illustrative values.
        </SectionHead>
      </Reveal>
      <Reveal className="mt-12" delay={0.05}>
        <FeatureBento />
      </Reveal>
    </section>

    {/* Anatomy of a funnel */}
    <section id="anatomy" className="relative scroll-mt-20 py-20">
      <Reveal>
        <SectionHead pill="How funnels leak" title={<>Every visitor ends up <em className="text-signal">somewhere</em>.</>}>
          A funnel is a marble run. Each stage is a gate: some people roll on, the rest drop into a column. Hover a gate to
          read it — the columns always add up to 100.
        </SectionHead>
      </Reveal>
      <Reveal className="mt-12" delay={0.05}>
        <LeakBenchFigure />
      </Reveal>
      <div className="relative mt-14">
        <Rule />
        <div className="grid md:grid-cols-3">
          {MATH.map((m, i) => (
            <Reveal key={m.k} delay={i * 0.05} className={`px-6 py-7 ${i > 0 ? "md:border-l md:border-dashed md:border-foreground/15" : ""}`}>
              <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{m.k}</p>
              <p className="mt-2 font-mono text-lg">{m.f}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{m.body}</p>
            </Reveal>
          ))}
        </div>
        <Rule />
      </div>
      <div className="mt-10 flex justify-center">
        <Button asChild variant="outline" className="bg-card">
          <Link href="/learn">
            Read the full guide <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </section>

    {/* Modules */}
    <section id="modules" className="relative scroll-mt-20 pb-20">
      <Reveal>
        <SectionHead pill="Modules" title="What you can do in SignalFlow">
          Six modules on one engine. Pick a tab to see what it answers.
        </SectionHead>
      </Reveal>
      <Reveal className="mt-12">
        <ModuleTabs />
      </Reveal>

      <div className="mt-10 flex justify-center">
        <Button asChild variant="outline" className="bg-card">
          <Link href="/product">
            See every module <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </section>

    {/* Tracker */}
    <section id="tracker" className="relative scroll-mt-20 pb-24">
      <div className="grid items-center gap-10 md:grid-cols-2 [&>*]:min-w-0">
        <Reveal>
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">Website tracker</p>
          <h2 className="mt-4 font-heading text-5xl leading-[1] tracking-tight text-balance">One line, and your own events start landing.</h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            Page views, clicks, sessions and UTMs, sent with a beacon that never slows the page. Custom events with one
            call. It honours Do Not Track, and this page runs it too.
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            <Button asChild variant="outline" className="bg-card">
              <Link href="/docs">
                Read the docs <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/tracker">See live events</Link>
            </Button>
          </div>
        </Reveal>
        <Reveal delay={0.05}>
          <TrackerSnippet />
        </Reveal>
      </div>
    </section>

    {/* Closing CTA */}
    <section className="relative">
      <Rule />
      <div className="relative overflow-hidden px-6 py-20 text-center">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle,color-mix(in_oklch,var(--foreground)_10%,transparent)_1px,transparent_1.2px)] [background-size:14px_14px] [mask-image:radial-gradient(ellipse_50%_70%_at_50%_50%,#000_20%,transparent_100%)]" />
        <h2 className="relative mx-auto max-w-3xl font-heading text-6xl leading-[0.95] tracking-tight text-balance md:text-7xl">
          Find the leak. Run the test. <em className="text-signal">Grow.</em>
        </h2>
        <div className="relative mt-9 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" className="rounded-full px-5">
            <Link href="/start">
              Start free <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full bg-card px-5">
            <Link href="/overview">Explore the demo</Link>
          </Button>
        </div>
      </div>
      <Rule />
    </section>
    </>
  );
}
