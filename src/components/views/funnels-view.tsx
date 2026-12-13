"use client";

import { FlaskConical } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Area, AreaChart, ChartTooltip, FunnelChart, Grid, XAxis } from "@/components/charts";
import { DeltaBadge, Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/hooks/use-dataset";
import { channelStats, deviceSplit, sumStages } from "@/lib/data";
import { fmtNumber, fmtPercent } from "@/lib/format";
import { TEMPLATE_LIST, type TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";

export function FunnelsView() {
  const base = useDataset();
  const [override, setOverride] = useState<TemplateId | null>(null);
  const d = useDataset(override ?? undefined);
  const { t, current, previous, days } = d;
  const [selected, setSelected] = useState(1);
  const [hovered, setHovered] = useState<number | null>(null);
  const stageIndex = Math.min(selected, t.funnel.length - 1);

  const stages = useMemo(() => sumStages(current), [current]);
  const prevStages = useMemo(() => sumStages(previous), [previous]);
  const channels = useMemo(() => channelStats(t, current), [t, current]);

  // Reach-style funnels span 100×+; a square-root shape keeps later stages visible.
  const compressed = stages[0] / Math.max(1, stages[stages.length - 1]) > 40;
  const funnelData = t.funnel.map((s, i) => ({
    label: s.label,
    value: compressed ? Math.sqrt(stages[i]) : stages[i],
    displayValue: `${fmtNumber(stages[i], { compact: true })} · ${fmtPercent(stages[i] / Math.max(1, stages[0]), stages[i] / stages[0] < 0.01 ? 2 : 0)}`,
  }));
  const stage = t.funnel[stageIndex];
  const from = stageIndex > 0 ? t.funnel[stageIndex - 1] : null;
  const stepRate = from ? stages[stageIndex] / Math.max(1, stages[stageIndex - 1]) : 1;
  const prevStepRate = from ? prevStages[stageIndex] / Math.max(1, prevStages[stageIndex - 1]) : 1;
  const lost = from ? stages[stageIndex - 1] - stages[stageIndex] : 0;
  const overall = stages[0] ? stages[stageIndex] / stages[0] : 0;

  const trend = useMemo(
    () =>
      current.map((r) => ({
        date: r.date,
        value: stageIndex > 0 ? r.stages[stageIndex] / Math.max(1, r.stages[stageIndex - 1]) : r.stages[0],
      })),
    [current, stageIndex],
  );

  const byChannel = channels
    .map((c) => ({
      id: c.id,
      label: c.label,
      rate: stageIndex > 0 ? c.stages[stageIndex] / Math.max(1, c.stages[stageIndex - 1]) : c.share,
      volume: c.stages[stageIndex],
    }))
    .sort((a, b) => b.rate - a.rate);
  const maxRate = Math.max(...byChannel.map((c) => c.rate), 1e-9);
  const liveDevices = d.live?.state.data?.devices;
  const deviceAt = (k: number) => (d.live ? (liveDevices?.[k] ?? []) : deviceSplit(t, stages, k));
  const devices = deviceAt(stageIndex);
  const devicesPrev = stageIndex > 0 ? deviceAt(stageIndex - 1) : null;
  // Live sites with no traffic yet (or still loading) have nothing to chart.
  const emptyNote = d.live?.state.status === "loading" ? "Loading…" : "No events in this range yet.";

  return (
    <Page>
      <PageHeader
        eyebrow={`Funnel explorer · last ${days} days`}
        title={
          <>
            Where do people <em className="text-signal">drop off</em>?
          </>
        }
        description="Every business has a different journey. Pick a funnel template, then click a stage to see who makes it through, who doesn't, and how it changes over time."
      />

      {/* Funnel template switcher — the selected pill glides between options (spatial consistency). */}
      <div role="tablist" aria-label="Funnel template" className="inline-flex rounded-xl border bg-card p-1">
        {TEMPLATE_LIST.map((tpl) => {
          const active = (override ?? base.t.id) === tpl.id;
          return (
            <button
              key={tpl.id}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setOverride(tpl.id === base.t.id ? null : tpl.id);
                setSelected(1);
              }}
              className={cn(
                "relative rounded-lg px-3.5 py-1.5 text-[13px] transition-colors duration-150",
                active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="funnel-template-pill"
                  className="absolute inset-0 bg-primary"
                  style={{ borderRadius: 8 }}
                  transition={{ type: "spring", duration: 0.35, bounce: 0 }}
                />
              )}
              <span className="relative">{tpl.label}</span>
            </button>
          );
        })}
      </div>

      <Panel bodyClassName="p-0">
        <div className="px-4 pt-6 md:px-8">
          {stages[0] === 0 ? (
            <EmptyChart aspect="3.2 / 1">{emptyNote}</EmptyChart>
          ) : (
          <FunnelChart
            key={t.id}
            data={funnelData}
            orientation="horizontal"
            color="var(--chart-1)"
            layers={3}
            style={{ aspectRatio: "3.2 / 1" }}
            hoveredIndex={hovered ?? stageIndex}
            onHoverChange={setHovered}
            showPercentage={false}
            showValues
            showLabels
            formatValue={(v) => fmtNumber(v, { compact: true })}
            staggerDelay={0.06}
          />
          )}
        </div>
        {compressed && (
          <p className="px-4 pt-2 text-right text-[11px] text-muted-foreground md:px-8">
            Shape uses a square-root scale so small stages stay visible; numbers are exact.
          </p>
        )}
        <div
          role="tablist"
          aria-label="Funnel stages"
          className="mt-4 grid border-t"
          style={{ gridTemplateColumns: `repeat(${t.funnel.length}, minmax(0, 1fr))` }}
        >
          {t.funnel.map((s, i) => {
            const active = i === stageIndex;
            const rate = i > 0 ? stages[i] / Math.max(1, stages[i - 1]) : null;
            return (
              <button
                key={s.id}
                role="tab"
                aria-selected={active}
                onClick={() => setSelected(i)}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                className={cn(
                  "relative min-w-0 border-r px-3 py-3 text-left transition-colors duration-150 last:border-r-0 md:px-5",
                  active ? "bg-accent/50" : "hover:bg-accent/30",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="funnel-stage-marker"
                    className="absolute inset-x-0 top-0 h-0.5 bg-signal"
                    transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  />
                )}
                <span className="block truncate text-xs text-muted-foreground">
                  {i + 1}. {s.label}
                </span>
                <span className="mt-1 block font-mono text-sm tabular">{fmtNumber(stages[i], { compact: true })}</span>
                {rate !== null && (
                  <span
                    className={cn(
                      "mt-0.5 block font-mono text-[11px] tabular",
                      rate < s.benchmark ? "text-signal" : "text-muted-foreground",
                    )}
                  >
                    {fmtPercent(rate)} step
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Stage detail: a short crossfade with a directional hint, so switching stages reads as one surface changing. */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={`${t.id}-${stageIndex}`}
          initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -4, filter: "blur(2px)", transition: { duration: 0.12 } }}
          transition={{ type: "spring", duration: 0.3, bounce: 0 }}
          className="grid gap-4 xl:grid-cols-3"
        >
          <Panel className="xl:col-span-1">
            <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
              Stage {stageIndex + 1} · {stage.event}
            </p>
            {from ? (
              <h2 className="mt-3 font-heading text-3xl leading-tight tracking-tight text-balance">
                {fmtPercent(1 - stepRate, 0)} of people who reached <em>{from.label.toLowerCase()}</em> never reached{" "}
                <em>{stage.label.toLowerCase()}</em>.
              </h2>
            ) : (
              <h2 className="mt-3 font-heading text-3xl leading-tight tracking-tight text-balance">
                {fmtNumber(stages[0], { compact: true })} people entered the funnel.
              </h2>
            )}
            <p className="mt-2 text-sm text-muted-foreground">{stage.description}.</p>
            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5">
              <Stat label={from ? "Step conversion" : "Entered"} value={from ? fmtPercent(stepRate) : fmtNumber(stages[0])}>
                {from && <DeltaBadge value={(stepRate - prevStepRate) / Math.max(prevStepRate, 1e-9)} />}
              </Stat>
              <Stat label="Benchmark" value={from ? fmtPercent(stage.benchmark, 0) : "—"}>
                {from && (
                  <span className={cn("text-[11px]", stepRate < stage.benchmark ? "text-signal" : "text-muted-foreground")}>
                    {stepRate < stage.benchmark ? "Below typical" : "At or above typical"}
                  </span>
                )}
              </Stat>
              <Stat label="People lost here" value={from ? fmtNumber(lost) : "—"} />
              <Stat label="Of everyone who entered" value={fmtPercent(overall, overall < 0.01 ? 2 : 1)} />
            </dl>
            {from && (
              <Button asChild variant="outline" size="sm" className="mt-6">
                <Link
                  href={`/experiments?${new URLSearchParams({
                    new: "1",
                    name: `Improve ${from.label} → ${stage.label}`,
                    metric: `${from.label} → ${stage.label}`,
                    hypothesis: `If we remove friction between ${from.label.toLowerCase()} and ${stage.label.toLowerCase()}, more people will reach ${stage.label.toLowerCase()} because ${fmtPercent(1 - stepRate, 0)} currently drop off here.`,
                  })}`}
                >
                  <FlaskConical data-icon="inline-start" />
                  Test a fix for this step
                </Link>
              </Button>
            )}
          </Panel>

          <Panel
            title={from ? "Step conversion over time" : `${stage.label} over time`}
            description={from ? `${from.label} → ${stage.label}, daily` : "Daily volume"}
            className="xl:col-span-2"
          >
            {trend.every((p) => !p.value) ? (
              <EmptyChart aspect="2.8 / 1">{emptyNote}</EmptyChart>
            ) : (
            <AreaChart data={trend} aspectRatio="2.8 / 1" margin={{ left: 8, right: 8 }}>
              <Grid horizontal fadeHorizontal />
              <Area dataKey="value" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.18} strokeWidth={2} />
              <XAxis />
              <ChartTooltip
                rows={(p) => [
                  {
                    color: "var(--chart-1)",
                    label: from ? "Step conversion" : stage.label,
                    value: from ? fmtPercent(Number(p.value)) : fmtNumber(Number(p.value)),
                  },
                ]}
              />
            </AreaChart>
            )}
          </Panel>

          <Panel
            title="By channel"
            description={from ? `Who makes it from ${from.label.toLowerCase()} to ${stage.label.toLowerCase()}` : "Share of people entering"}
            className="xl:col-span-2"
          >
            <ul className="space-y-3">
              {byChannel.map((c, i) => (
                <li key={c.id} className="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-[13px] md:grid-cols-[160px_1fr_auto]">
                  <span className="truncate">{c.label}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out-expo)]"
                      style={{
                        transform: `scaleX(${c.rate / maxRate})`,
                        background: i === 0 ? "var(--chart-positive)" : i === byChannel.length - 1 ? "var(--signal)" : "var(--chart-1)",
                      }}
                    />
                  </div>
                  <span className="w-28 text-right font-mono text-xs tabular">
                    {fmtPercent(c.rate, 1)}
                    <span className="ml-2 text-muted-foreground">{fmtNumber(c.volume, { compact: true })}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="By device" description="Mobile usually leaks more at each step">
            <ul className="space-y-4">
              {devices.map((dv, i) => {
                const share = dv.value / Math.max(1, stages[stageIndex]);
                const prevShare = devicesPrev ? devicesPrev[i].value / Math.max(1, stages[stageIndex - 1]) : null;
                return (
                  <li key={dv.label}>
                    <div className="mb-1 flex justify-between text-[13px]">
                      <span>{dv.label}</span>
                      <span className="font-mono text-xs tabular">
                        {fmtPercent(share, 0)}
                        {prevShare !== null && (
                          <span className="ml-2 text-muted-foreground">was {fmtPercent(prevShare, 0)}</span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full origin-left rounded-full bg-chart-3 transition-transform duration-500 ease-[var(--ease-out-expo)]"
                        style={{ transform: `scaleX(${share})` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </motion.div>
      </AnimatePresence>
    </Page>
  );
}

function Stat({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex items-center gap-2">
        <span className="font-heading text-2xl leading-none tabular">{value}</span>
        {children}
      </dd>
    </div>
  );
}

function EmptyChart({ aspect, children }: { aspect: string; children: React.ReactNode }) {
  return (
    <p className="flex items-center justify-center px-6 text-center text-sm text-muted-foreground" style={{ aspectRatio: aspect }}>
      {children}
    </p>
  );
}
