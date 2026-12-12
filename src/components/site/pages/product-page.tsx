import {
  Activity,
  ArrowRight,
  BarChart3,
  Calculator,
  Command,
  Database,
  FileUp,
  Gauge,
  Keyboard,
  LayoutTemplate,
  Link2,
  Moon,
  Radio,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Rule, SectionHead } from "@/components/landing/frame";
import { ModuleTabs } from "@/components/landing/module-tabs";
import { Reveal } from "@/components/landing/reveal";
import { PageHero } from "@/components/site/page-hero";
import { Button } from "@/components/ui/button";

const MORE = [
  { icon: BarChart3, name: "Google Analytics 4", note: "Your property, live" },
  { icon: Activity, name: "Website tracker", note: "Page views, clicks, UTMs" },
  { icon: Link2, name: "UTM builder", note: "Tag and copy links" },
  { icon: FileUp, name: "CSV import", note: "Any platform's export" },
  { icon: Command, name: "Command menu", note: "⌘K to anywhere" },
  { icon: Calculator, name: "Sample size", note: "Before you test" },
  { icon: Radio, name: "Live events", note: "See them land" },
  { icon: LayoutTemplate, name: "Three templates", note: "Business, store, creator" },
  { icon: Gauge, name: "Benchmarks", note: "Every funnel stage" },
  { icon: Keyboard, name: "Shortcuts", note: "g then a letter" },
  { icon: Database, name: "Your database", note: "Turso (libSQL)" },
  { icon: Moon, name: "Dark mode", note: "Light first" },
  { icon: ShieldCheck, name: "Privacy", note: "Honours Do Not Track" },
  { icon: Gauge, name: "Recommendations", note: "Rules with evidence" },
  { icon: Calculator, name: "Significance", note: "Two-proportion z-test" },
  { icon: Radio, name: "Social growth", note: "Followers by platform" },
];

const LOOP = [
  { n: "01", name: "Acquire", note: "Channels and campaigns bring people in." },
  { n: "02", name: "Measure", note: "The tracker and GA4 record what they do." },
  { n: "03", name: "Analyse", note: "Funnels show where they leave." },
  { n: "04", name: "Experiment", note: "Test a fix with a real verdict." },
  { n: "05", name: "Improve", note: "Ship the winner, find the next leak." },
];

const KEYS = [
  { keys: ["⌘", "K"], does: "Open the command menu, on any page" },
  { keys: ["g", "o"], does: "Go to the growth overview" },
  { keys: ["g", "f"], does: "Go to the funnel explorer" },
  { keys: ["g", "a"], does: "Go to Google Analytics" },
  { keys: ["g", "e"], does: "Go to the experiment studio" },
  { keys: ["⌘", "B"], does: "Collapse the dashboard sidebar" },
];

export function ProductPage() {
  return (
    <>
      <PageHero eyebrow="Product" title={<>Six modules. <em className="text-signal">One engine.</em></>}>
        Overview, funnels, social, campaigns, experiments and recommendations share one data model, so a leak you find in
        one becomes a test in another.
      </PageHero>

      <section className="relative pb-20">
        <Reveal>
          <ModuleTabs />
        </Reveal>
      </section>

      <section className="relative pb-20">
        <Reveal>
          <SectionHead pill="More inside" title="The details that make it a tool, not a mockup" />
        </Reveal>
        <div className="relative mt-12">
          <Rule />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {MORE.map((f, i) => (
              <div
                key={f.name}
                className={`group flex items-center gap-3.5 border-dashed border-foreground/15 px-4 py-4 ${i % 4 ? "lg:border-l" : ""} ${i % 2 ? "sm:max-lg:border-l" : ""} ${i >= 4 ? "lg:border-t" : ""} ${i >= 2 ? "sm:max-lg:border-t" : ""} ${i >= 1 ? "max-sm:border-t" : ""}`}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-md border bg-card transition-transform duration-150 group-hover:-translate-y-px">
                  <f.icon className="size-4 text-muted-foreground transition-colors duration-150 group-hover:text-signal" />
                </span>
                <span>
                  <span className="block text-[15px] font-medium leading-tight">{f.name}</span>
                  <span className="block text-xs text-muted-foreground">{f.note}</span>
                </span>
              </div>
            ))}
          </div>
          <Rule />
        </div>
      </section>

      <section className="relative pb-20">
        <Reveal>
          <SectionHead pill="The loop" title="Acquire. Measure. Analyse. Experiment. Improve." />
        </Reveal>
        <div className="relative mt-12">
          <Rule />
          <ol className="grid sm:grid-cols-5">
            {LOOP.map((s, i) => (
              <li
                key={s.n}
                className={`relative px-5 py-6 ${i > 0 ? "max-sm:border-t max-sm:border-dashed max-sm:border-foreground/15 sm:border-l sm:border-dashed sm:border-foreground/15" : ""}`}
              >
                <span className="font-mono text-[11px] text-signal">{s.n}</span>
                <p className="mt-2 font-heading text-2xl tracking-tight">{s.name}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.note}</p>
              </li>
            ))}
          </ol>
          <Rule />
        </div>
      </section>

      <section className="relative pb-24">
        <div className="grid items-start gap-10 md:grid-cols-2">
          <Reveal>
            <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">Keyboard first</p>
            <h2 className="mt-4 font-heading text-5xl leading-[1] tracking-tight text-balance">Everything is a keystroke away.</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
              Press ⌘K (Ctrl K on Windows) on any page, this one included, to search pages, modules, templates and date
              ranges.
            </p>
            <Button asChild className="mt-7 rounded-full px-5">
              <Link href="/overview">
                Try it in the demo <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </Reveal>
          <Reveal delay={0.05}>
            <ul className="divide-y divide-dashed divide-foreground/15 rounded-xl border bg-card">
              {KEYS.map((k) => (
                <li key={k.does} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">{k.does}</span>
                  <span className="flex shrink-0 gap-1">
                    {k.keys.map((key) => (
                      <kbd key={key} className="grid h-6 min-w-6 place-items-center rounded-md border bg-background px-1.5 font-mono text-[11px]">
                        {key}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}
