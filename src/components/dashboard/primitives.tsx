"use client";

import NumberFlow from "@number-flow/react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { AreaSparkline } from "@/components/charts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { flowFormat, fmtDelta } from "@/lib/format";
import type { MetricFormat } from "@/lib/templates";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1400px] space-y-6 p-4 pb-16 md:p-8", className)}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pt-2 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-2 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{eyebrow}</p>
        )}
        <h1 className="font-heading text-4xl leading-[1.05] tracking-tight text-balance md:text-5xl">{title}</h1>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground text-pretty">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground shadow-[0_1px_2px_oklch(0_0_0/0.03)]", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 px-5 pt-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-medium">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("flex-1 p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function DeltaBadge({ value, invert, className }: { value: number; invert?: boolean; className?: string }) {
  const flat = Math.abs(value) < 0.005;
  const good = invert ? value < 0 : value > 0;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular",
        flat
          ? "bg-muted text-muted-foreground"
          : good
            ? "bg-chart-positive/12 text-[color-mix(in_oklch,var(--chart-positive),var(--foreground)_25%)]"
            : "bg-chart-negative/12 text-[color-mix(in_oklch,var(--chart-negative),var(--foreground)_20%)]",
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {fmtDelta(value)}
    </span>
  );
}

export function KpiCard({
  label,
  hint,
  value,
  format,
  change,
  invert,
  series,
  color = "var(--chart-1)",
  active,
  onSelect,
}: {
  label: string;
  hint: string;
  value: number;
  format: MetricFormat;
  change?: number;
  invert?: boolean;
  series: { date: Date; value: number }[];
  color?: string;
  active?: boolean;
  onSelect?: () => void;
}) {
  const Comp = onSelect ? "button" : "div";
  return (
    <Comp
      type={onSelect ? "button" : undefined}
      onClick={onSelect}
      aria-pressed={onSelect ? active : undefined}
      className={cn(
        "group relative flex min-w-0 flex-col rounded-xl border bg-card p-4 text-left transition-[border-color,box-shadow] duration-150",
        onSelect && "hover:border-foreground/20",
        active && "border-foreground/40 shadow-[0_0_0_1px_var(--foreground)]/10",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="truncate text-xs text-muted-foreground underline decoration-dotted decoration-muted-foreground/40 underline-offset-4">
              {label}
            </span>
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
        {change !== undefined && <DeltaBadge value={change} invert={invert} />}
      </div>
      <NumberFlow
        value={value}
        format={flowFormat(format)}
        locales="en"
        className="mt-2 font-heading text-[2rem] leading-none tracking-tight tabular"
      />
      <div className="-mx-1 mt-3 h-9">
        <AreaSparkline data={series} dataKey="value" height={36} color={color} fillOpacity={0.18} />
      </div>
    </Comp>
  );
}

export function LegendDot({ color, label, value }: { color: string; label: string; value?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
      {label}
      {value !== undefined && <span className="font-mono text-foreground tabular">{value}</span>}
    </span>
  );
}

export const SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];
