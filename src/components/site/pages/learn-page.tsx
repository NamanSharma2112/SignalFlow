import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { LeakBenchFigure } from "@/components/figures/leak-bench/figure";
import { BIGGEST, CONVERTED, GATES, pct, per100 } from "@/components/figures/leak-bench/model";
import { Rule, SectionHead } from "@/components/landing/frame";
import { Reveal } from "@/components/landing/reveal";
import { PageHero } from "@/components/site/page-hero";
import { Button } from "@/components/ui/button";

const MATH = [
  { k: "Drop rate", f: "1 − continue rate", body: `How steep one gate is. ${GATES[2].to} drops ${pct(GATES[2].drop)} of the people who reach it.` },
  { k: "Lost per 100", f: "reach × drop rate", body: `How many people a gate costs you. ${BIGGEST.to} costs ${per100(BIGGEST.lost)} of every 100 visitors.` },
  { k: "Conversion", f: "∏ continue rates", body: `Every rate multiplied through: ${per100(CONVERTED)} of 100 buy.` },
];

/** What a 5-point better continue rate at each gate is worth, end to end. */
const LIFTS = GATES.map((g) => {
  const better = Math.min(1, g.rate + 0.05);
  const converted = (CONVERTED * better) / g.rate;
  return { gate: g, converted, gain: converted / CONVERTED - 1 };
});
const BEST_LIFT = LIFTS.reduce((a, b) => (b.gain > a.gain ? b : a));

const GLOSSARY = [
  { term: "Funnel", body: "The ordered steps between a first visit and the outcome you want: a purchase, a lead, a subscriber." },
  { term: "Continue rate", body: "The share of people at one step who reach the next. Also called step conversion." },
  { term: "Drop rate", body: "1 − continue rate. The share of people a step loses." },
  { term: "Conversion rate", body: "The share of people who enter the funnel and reach the end: every continue rate multiplied together." },
  { term: "Benchmark", body: "A typical continue rate for that step in your kind of business. A gap below it is a lead, not a verdict." },
  { term: "Session", body: "One visit: a run of activity that ends after 30 minutes of inactivity (GA4's default)." },
  { term: "Key event", body: "GA4's name for an event you mark as important, such as purchase or generate_lead. It used to be called a conversion." },
  { term: "UTM parameters", body: "Tags on a link (utm_source, utm_medium, utm_campaign) that tell analytics which campaign sent the visit." },
  { term: "Attribution", body: "Giving credit for an outcome to the channel or campaign that brought the person in." },
  { term: "Statistical significance", body: "How unlikely a test result is if the change did nothing. SignalFlow uses a two-proportion z-test at 95%." },
];

export function LearnPage() {
  return (
    <>
      <PageHero eyebrow="How funnels leak" title={<>Every visitor ends up <em className="text-signal">somewhere</em>.</>}>
        A funnel is a marble run. Each step is a gate: some people roll on, the rest drop out. This guide uses a sample
        online store to show how to read drop rates and where to fix first.
      </PageHero>

      <section className="relative pb-16">
        <Reveal>
          <LeakBenchFigure />
        </Reveal>
        <div className="relative mt-14">
          <Rule />
          <div className="grid md:grid-cols-3">
            {MATH.map((m, i) => (
              <div key={m.k} className={`px-6 py-7 ${i > 0 ? "md:border-l md:border-dashed md:border-foreground/15" : ""}`}>
                <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{m.k}</p>
                <p className="mt-2 font-mono text-lg">{m.f}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{m.body}</p>
              </div>
            ))}
          </div>
          <Rule />
        </div>
      </section>

      <section className="relative pb-20">
        <Reveal>
          <SectionHead pill="Worked example" title="Read the funnel gate by gate">
            Per 100 visitors to the sample store. The steepest gate and the costliest gate are not always the same one.
          </SectionHead>
        </Reveal>
        <Reveal className="mt-10 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b text-left font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                <th className="px-4 py-3 font-normal">Gate</th>
                <th className="px-4 py-3 text-right font-normal">Reach it</th>
                <th className="px-4 py-3 text-right font-normal">Continue</th>
                <th className="px-4 py-3 text-right font-normal">Benchmark</th>
                <th className="px-4 py-3 text-right font-normal">Drop rate</th>
                <th className="px-4 py-3 text-right font-normal">Lost per 100</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {GATES.map((g) => {
                const below = g.rate < g.benchmark;
                return (
                  <tr key={g.index} className={`border-b border-dashed border-foreground/10 last:border-0 ${g.index === BIGGEST.index ? "bg-signal/5" : ""}`}>
                    <td className="px-4 py-3">
                      {g.from} → <span className="font-medium">{g.to}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{per100(g.reach)}</td>
                    <td className="px-4 py-3 text-right font-mono">{pct(g.rate)}</td>
                    <td className={`px-4 py-3 text-right font-mono ${below ? "text-signal" : "text-muted-foreground"}`}>{pct(g.benchmark)}</td>
                    <td className="px-4 py-3 text-right font-mono">{pct(g.drop)}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{per100(g.lost)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Reveal>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Orange benchmarks: this store continues fewer people than is typical at that gate.
        </p>
      </section>

      <section className="relative pb-20">
        <Reveal>
          <SectionHead pill="Where to fix first" title="Five points better, at each gate">
            Conversion is every continue rate multiplied together, so the same 5-point gain is worth most where the rate is
            lowest.
          </SectionHead>
        </Reveal>
        <div className="relative mt-12">
          <Rule />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4">
            {LIFTS.map((l, i) => (
              <div
                key={l.gate.index}
                className={`px-5 py-6 ${i > 0 ? "lg:border-l lg:border-dashed lg:border-foreground/15" : ""} ${i % 2 ? "sm:max-lg:border-l sm:max-lg:border-dashed sm:max-lg:border-foreground/15" : ""} ${i >= 2 ? "sm:max-lg:border-t sm:max-lg:border-dashed sm:max-lg:border-foreground/15" : ""} ${i > 0 ? "max-sm:border-t max-sm:border-dashed max-sm:border-foreground/15" : ""}`}
              >
                <p className="text-sm text-muted-foreground">
                  {l.gate.to}: {pct(l.gate.rate)} → {pct(Math.min(1, l.gate.rate + 0.05))}
                </p>
                <p className={`mt-2 font-heading text-4xl tracking-tight ${l === BEST_LIFT ? "text-signal" : ""}`}>+{Math.round(l.gain * 100)}%</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  more buyers ({per100(CONVERTED)} → {per100(l.converted)} per 100)
                </p>
              </div>
            ))}
          </div>
          <Rule />
        </div>
      </section>

      <section className="relative pb-20">
        <Reveal>
          <SectionHead pill="Glossary" title="The words, plainly" />
        </Reveal>
        <dl className="mx-auto mt-12 grid max-w-4xl gap-x-10 gap-y-6 md:grid-cols-2">
          {GLOSSARY.map((g) => (
            <div key={g.term} className="border-t border-dashed border-foreground/15 pt-4">
              <dt className="font-medium">{g.term}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{g.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="relative pb-24 text-center">
        <h2 className="mx-auto max-w-2xl font-heading text-5xl leading-[1] tracking-tight text-balance">Find the leak in your own funnel.</h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="rounded-full px-5">
            <Link href="/funnels">
              Open the funnel explorer <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full bg-card px-5">
            <Link href="/integrations">Connect your data</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
