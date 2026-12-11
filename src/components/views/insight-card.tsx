"use client";

import { AlertTriangle, FlaskConical, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Insight } from "@/lib/insights";
import { cn } from "@/lib/utils";

const KIND = {
  opportunity: { icon: Sparkles, label: "Opportunity", tone: "text-chart-1 bg-chart-1/10" },
  warning: { icon: AlertTriangle, label: "Needs attention", tone: "text-signal bg-signal/10" },
  win: { icon: TrendingUp, label: "Working well", tone: "text-[color-mix(in_oklch,var(--chart-positive),var(--foreground)_25%)] bg-chart-positive/12" },
} as const;

export function experimentHref(i: Insight) {
  if (!i.experiment) return "/experiments?new=1";
  const q = new URLSearchParams({ new: "1", ...i.experiment });
  return `/experiments?${q.toString()}`;
}

export function InsightCard({ insight: i, compact }: { insight: Insight; compact?: boolean }) {
  const k = KIND[i.kind];
  if (compact) {
    return (
      <Link
        href="/insights"
        className="group flex gap-3 rounded-lg border border-transparent p-2 transition-colors duration-150 hover:border-border hover:bg-accent/40"
      >
        <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md", k.tone)}>
          <k.icon className="size-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] leading-snug font-medium text-pretty">{i.title}</span>
          <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">{i.action}</span>
        </span>
      </Link>
    );
  }
  return (
    <article className="flex h-full flex-col rounded-xl border bg-card p-5">
      <div className="flex items-center gap-2">
        <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium", k.tone)}>
          <k.icon className="size-3.5" />
          {k.label}
        </span>
        <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{i.area}</span>
      </div>
      <h3 className="mt-4 font-heading text-2xl leading-tight tracking-tight text-balance">{i.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">{i.body}</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-y py-3">
        {i.evidence.map((e) => (
          <div key={e.label} className="min-w-0">
            <dt className="truncate text-[11px] text-muted-foreground">{e.label}</dt>
            <dd className="font-mono text-sm tabular">{e.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex-1 text-sm leading-relaxed">
        <span className="font-medium">Next step: </span>
        {i.action}
      </p>
      {i.experiment && (
        <Button asChild variant="outline" size="sm" className="mt-4 self-start">
          <Link href={experimentHref(i)}>
            <FlaskConical data-icon="inline-start" />
            Turn into experiment
          </Link>
        </Button>
      )}
    </article>
  );
}
