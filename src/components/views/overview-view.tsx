"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  ChartTooltip,
  Grid,
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
  Ring,
  RingCenter,
  RingChart,
  XAxis,
} from "@/components/charts";
import {
  KpiCard,
  LegendDot,
  Page,
  PageHeader,
  Panel,
  SERIES_COLORS,
} from "@/components/dashboard/primitives";
import { LiveFeed } from "@/components/dashboard/live-feed";
import { InsightCard } from "@/components/views/insight-card";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/hooks/use-dataset";
import { channelStats, delta, kpiSeries, kpiValue, sumStages } from "@/lib/data";
import { fmtDate, fmtDelta, fmtMetric, fmtNumber, fmtPercent } from "@/lib/format";
import { generateInsights } from "@/lib/insights";

const HEADLINES = {
  business: "How is the business growing?",
  ecommerce: "How is the store growing?",
  creator: "How is your audience growing?",
} as const;

export function OverviewView() {
  const d = useDataset();
  const { t, current, previous, days } = d;
  const [metric, setMetric] = useState(t.kpis[0].id);
  const kpi = t.kpis.find((k) => k.id === metric) ?? t.kpis[0];

  const kpis = useMemo(
    () =>
      t.kpis.map((k) => ({
        ...k,
        value: kpiValue(t, k.id, current),
        change: delta(kpiValue(t, k.id, current), kpiValue(t, k.id, previous)),
        series: kpiSeries(t, k.id, current),
      })),
    [t, current, previous],
  );

  const chartData = useMemo(() => {
    const cur = kpiSeries(t, kpi.id, current);
    const prev = kpiSeries(t, kpi.id, previous);
    return cur.map((p, i) => ({ date: p.date, current: p.value, previous: prev[i]?.value ?? 0 }));
  }, [t, kpi.id, current, previous]);

  const channels = useMemo(() => channelStats(t, current), [t, current]);
  const stages = useMemo(() => sumStages(current), [current]);
  const insights = useMemo(
    () => generateInsights(t, current, previous, d.posts, d.experiments).slice(0, 3),
    [t, current, previous, d.posts, d.experiments],
  );

  const heatmap = useMemo(() => {
    // GitHub-style calendar of daily conversions over the last 26 weeks.
    const rows = d.history;
    const firstSunday = rows.findIndex((r) => r.date.getDay() === 0);
    const cols = [];
    for (let i = firstSunday, c = 0; i < rows.length; i += 7, c++) {
      cols.push({
        bin: c,
        bins: rows.slice(i, i + 7).map((r, j) => ({ bin: j, count: r.stages[r.stages.length - 1], date: r.date })),
      });
    }
    // The heatmap colours by level 0–4, so map each day to its quintile and keep
    // the real count for the tooltip. Shows relatively good and bad days.
    const counts = cols.flatMap((c) => c.bins.map((b) => b.count)).sort((a, b) => a - b);
    const q = [0.2, 0.4, 0.6, 0.8].map((p) => counts[Math.floor(p * (counts.length - 1))]);
    const real = new Map<number, number>();
    const leveled = cols.map((c) => ({
      ...c,
      bins: c.bins.map((b) => {
        real.set(b.date.getTime(), b.count);
        return { ...b, count: q.filter((x) => b.count > x).length };
      }),
    }));
    return { cols: leveled, real };
  }, [d.history]);

  const lead = kpis[0];
  const conv = kpis.find((k) => k.id === "customers");

  return (
    <Page>
      <PageHeader
        eyebrow={`Growth overview · ${t.label} · last ${days} days`}
        title={HEADLINES[t.id]}
        description={
          <>
            {lead.label} {lead.change >= 0 ? "grew" : "fell"}{" "}
            <span className="font-medium text-foreground">{fmtDelta(lead.change)}</span> to{" "}
            <span className="font-medium text-foreground">{fmtMetric(lead.value, lead.format, { compact: true })}</span>
            {conv && (
              <>
                , producing <span className="font-medium text-foreground">{fmtNumber(conv.value)}</span>{" "}
                {t.conversionLabel.toLowerCase()}
              </>
            )}
            . Best source: <span className="font-medium text-foreground">{channels[0]?.label}</span>.
          </>
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/insights">
              What should I do next? <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((k, i) => (
          <KpiCard
            key={k.id}
            label={k.label}
            hint={k.hint}
            value={k.value}
            format={k.format}
            change={k.change}
            invert={k.invert}
            series={k.series}
            color={SERIES_COLORS[i % SERIES_COLORS.length]}
            active={metric === k.id}
            onSelect={() => setMetric(k.id)}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title={`${kpi.label} over time`}
          description="Current period against the previous period of equal length. Click a metric above to switch."
          action={
            <div className="hidden gap-4 sm:flex">
              <LegendDot color="var(--chart-1)" label="This period" />
              <LegendDot color="var(--chart-6)" label="Previous" />
            </div>
          }
        >
          <AreaChart
            key={`${t.id}-${kpi.id}-${days}`}
            data={chartData}
            aspectRatio="2.05 / 1"
            margin={{ left: 8, right: 8 }}
          >
            <Grid horizontal fadeHorizontal />
            <Area dataKey="previous" stroke="var(--chart-6)" fill="var(--chart-6)" fillOpacity={0.06} strokeWidth={1.5} dashArray="4 4" dashFromIndex={0} />
            <Area dataKey="current" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.22} strokeWidth={2.25} />
            <XAxis />
            <ChartTooltip
              rows={(p) => [
                { color: "var(--chart-1)", label: "This period", value: fmtMetric(Number(p.current), kpi.format) },
                { color: "var(--chart-6)", label: "Previous", value: fmtMetric(Number(p.previous), kpi.format) },
              ]}
            />
          </AreaChart>
        </Panel>

        <Panel title="Where your audience comes from" description={`${t.trafficLabel} by channel · share and conversion after click`}>
          <div className="flex flex-col items-center gap-5">
            <RingChart
              key={t.id}
              data={channels.slice(0, 5).map((c, i) => ({
                label: c.label,
                value: c.stages[0],
                maxValue: Math.max(channels[0]?.stages[0] ?? 0, 1),
                color: SERIES_COLORS[i],
              }))}
              size={210}
              strokeWidth={11}
              ringGap={5}
            >
              {channels.slice(0, 5).map((c, i) => (
                <Ring key={c.id} index={i} />
              ))}
              <RingCenter defaultLabel="Total" formatOptions={{ notation: "compact", maximumFractionDigits: 1 }} />
            </RingChart>
            <ul className="w-full space-y-2">
              {channels.slice(0, 5).map((c, i) => (
                <li key={c.id} className="flex items-center gap-2 text-[13px]">
                  <span className="size-2 rounded-full" style={{ background: SERIES_COLORS[i] }} aria-hidden />
                  <span className="flex-1 truncate">{c.label}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular">{fmtPercent(c.share, 0)}</span>
                  <span className="w-16 text-right font-mono text-xs tabular" title="Conversion after click">
                    {fmtPercent(c.conversion, 2)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel
          title="Funnel snapshot"
          description={t.funnel.map((s) => s.label).join(" → ")}
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/funnels">
                Explore <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          }
        >
          <ol className="space-y-3">
            {t.funnel.map((s, i) => {
              const pct = stages[0] ? stages[i] / stages[0] : 0;
              const step = i === 0 ? 1 : stages[i - 1] ? stages[i] / stages[i - 1] : 0;
              return (
                <li key={s.id}>
                  <div className="mb-1 flex items-baseline justify-between text-[13px]">
                    <span>{s.label}</span>
                    <span className="font-mono text-xs tabular">
                      {fmtNumber(stages[i], { compact: true })}
                      {i > 0 && <span className="ml-2 text-muted-foreground">{fmtPercent(step)}</span>}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full origin-left rounded-full bg-chart-1 transition-transform duration-500 ease-[var(--ease-out-expo)]"
                      style={{ transform: `scaleX(${Math.max(pct, 0.012)})`, opacity: 1 - i * 0.12 }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel
          title="Live activity"
          description={d.live ? `Real events from ${d.live.site}` : "Sample stream plus real events from your tracker"}
          action={
            <span className="relative mt-1 flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-chart-positive opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-chart-positive" />
            </span>
          }
          bodyClassName="pt-3"
        >
          <LiveFeed key={`${t.id}-${d.live?.site ?? "sample"}`} t={t} max={6} sample={!d.live} site={d.live?.site} />
        </Panel>

        <Panel
          title="Recommended next steps"
          description="Rule-based, from this period's data"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/insights">
                All <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          }
          bodyClassName="space-y-2 pt-3"
        >
          {insights.map((i) => (
            <InsightCard key={i.id} insight={i} compact />
          ))}
        </Panel>
      </div>

      <Panel
        title={`Daily ${t.conversionLabel.toLowerCase()}`}
        description={`Last 26 weeks · ${fmtDate(d.history[0].date)} – ${fmtDate(d.anchor)}`}
      >
        <HeatmapInteractionProvider>
          <HeatmapInteractionBoundary>
            <div className="flex w-full flex-col gap-3">
              <HeatmapChart key={t.id} className="w-full" data={heatmap.cols} layout="fluid" gap={3}>
                <HeatmapCells />
                <HeatmapXAxis />
                <HeatmapYAxis />
                <HeatmapTooltip formatLabel={(_, date) => `${fmtNumber(heatmap.real.get(date.getTime()) ?? 0)} ${t.conversionLabel.toLowerCase()}`} />
              </HeatmapChart>
              <HeatmapLegend />
              <p className="sr-only">Colour shows quintiles of daily volume.</p>
            </div>
          </HeatmapInteractionBoundary>
        </HeatmapInteractionProvider>
      </Panel>
    </Page>
  );
}
