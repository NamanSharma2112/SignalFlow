"use client";

import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import { Area, AreaChart, ChartTooltip, FunnelChart, Grid, Ring, RingCenter, RingChart, XAxis } from "@/components/charts";
import { KpiCard, LegendDot, Page, PageHeader, Panel, SERIES_COLORS } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { rangeDays } from "@/lib/data";
import { fmtMetric, fmtNumber, fmtPercent } from "@/lib/format";
import { sampleGa4Report } from "@/lib/ga4/sample";
import type { Ga4Report, Ga4Response } from "@/lib/ga4/types";
import { useWorkspace } from "@/lib/store";
import type { MetricFormat, TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { SignInNotice } from "@/components/shell/access";
import { sessionReady } from "@/lib/auth/client";

type MetricId = "users" | "sessions" | "views" | "keyEvents" | "engagementRate";

const METRICS: { id: MetricId; label: string; hint: string; format: MetricFormat }[] = [
  { id: "users", label: "Active users", hint: "People who engaged with the site (GA4 activeUsers)", format: "number" },
  { id: "sessions", label: "Sessions", hint: "Visits, ending after 30 minutes of inactivity", format: "number" },
  { id: "views", label: "Views", hint: "Pages and screens viewed (GA4 screenPageViews)", format: "number" },
  { id: "keyEvents", label: "Key events", hint: "Events you marked as key events in GA4 (formerly conversions)", format: "number" },
  { id: "engagementRate", label: "Engagement rate", hint: "Share of sessions that lasted 10s+, had 2+ views or a key event", format: "percent" },
];

/** GA4 recommended events, in order, for each kind of business. */
const FUNNELS: Record<TemplateId, { event: string; label: string }[]> = {
  ecommerce: [
    { event: "page_view", label: "Visited" },
    { event: "view_item", label: "Viewed a product" },
    { event: "add_to_cart", label: "Added to cart" },
    { event: "begin_checkout", label: "Began checkout" },
    { event: "purchase", label: "Purchased" },
  ],
  business: [
    { event: "page_view", label: "Visited" },
    { event: "form_start", label: "Started a form" },
    { event: "generate_lead", label: "Became a lead" },
  ],
  creator: [
    { event: "page_view", label: "Visited" },
    { event: "scroll", label: "Read to the end" },
    { event: "click", label: "Clicked out" },
    { event: "sign_up", label: "Signed up" },
  ],
};

const change = (cur: number, prev: number) => (prev ? cur / prev - 1 : 0);
const fmtDuration = (s: number) => `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`;

type Loaded =
  | { status: "ready"; report: Ga4Report }
  | { status: "sample"; report: Ga4Report; missing: string[] }
  | { status: "error"; report: Ga4Report; error: string }
  | { status: "locked"; report: Ga4Report };
type State = { status: "loading" } | Loaded;

export function AnalyticsView() {
  const ws = useWorkspace();
  const days = rangeDays(ws.range);
  // Keyed by range: switching range shows the loading state until its reports arrive.
  const [loaded, setLoaded] = useState<{ days: number; state: Loaded } | null>(null);
  const state: State = loaded && loaded.days === days ? loaded.state : { status: "loading" };
  const [metric, setMetric] = useState<MetricId>("sessions");

  useEffect(() => {
    let live = true;
    const done = (s: Loaded) => live && setLoaded({ days, state: s });
    sessionReady()
      .then(({ user }) => (user ? fetch(`/api/ga4?days=${days}`, { cache: "no-store" }) : null))
      .then(async (r) => (!r || r.status === 401 ? null : ((await r.json()) as Ga4Response)))
      .then((res) => {
        if (!res) done({ status: "locked", report: sampleGa4Report(days) });
        else if (!res.connected) done({ status: "sample", report: sampleGa4Report(days), missing: res.missing });
        else if ("error" in res) done({ status: "error", report: sampleGa4Report(days), error: res.error });
        else done({ status: "ready", report: res });
      })
      .catch(() => done({ status: "error", report: sampleGa4Report(days), error: "Could not reach /api/ga4" }));
    return () => {
      live = false;
    };
  }, [days]);

  return (
    <Page>
      <PageHeader
        eyebrow={`Google Analytics 4 · last ${days} days`}
        title="What does Google Analytics say?"
        description="Your GA4 property's users, sessions, channels, pages and funnel, read through the Analytics Data API and compared with the period before."
        actions={<SourceBadge state={state} />}
      />
      {state.status === "loading" ? (
        <div role="status" className="flex items-center justify-center gap-3 rounded-xl border bg-card py-24 text-sm text-muted-foreground">
          <ThinkingOrb state="connecting" size={20} aria-label="Loading" />
          Fetching reports from Google Analytics…
        </div>
      ) : (
        <>
          {state.status === "sample" && <ConnectBanner missing={state.missing} />}
          {state.status === "error" && <ErrorBanner error={state.error} />}
          {state.status === "locked" && <SignInNotice what="Your Google Analytics data" />}
          <Dashboard report={state.report} template={ws.template} metric={metric} onMetric={setMetric} />
        </>
      )}
    </Page>
  );
}

function SourceBadge({ state }: { state: State }) {
  if (state.status === "ready")
    return (
      <Badge variant="outline" className="gap-1.5">
        <span className="size-1.5 rounded-full bg-chart-positive" aria-hidden />
        GA4 property {state.report.propertyId}
      </Badge>
    );
  if (state.status === "loading") return null;
  return (
    <Badge variant="outline" className="gap-1.5 border-dashed text-muted-foreground">
      <span className="size-1.5 rounded-full bg-chart-5" aria-hidden />
      Sample data
    </Badge>
  );
}

function ConnectBanner({ missing }: { missing: string[] }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-dashed bg-card p-5 md:flex-row md:items-center">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-background">
        <BarChart3 className="size-5 text-signal" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">Showing sample data. Connect your GA4 property to see your own.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {missing.includes("property")
            ? "Your Google account is connected; choose which property to show."
            : "Sign in with Google (read-only) or use a service-account key. Only you can see the connected property."}
        </p>
      </div>
      <Button asChild size="sm">
        <Link href="/account#ga4">
          {missing.includes("property") ? "Choose property" : "Connect GA4"} <ArrowRight data-icon="inline-end" />
        </Link>
      </Button>
    </div>
  );
}

function ErrorBanner({ error }: { error: string }) {
  const permission = /permission|PERMISSION_DENIED|sufficient/i.test(error);
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-chart-negative/40 bg-chart-negative/5 p-5">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-chart-negative" />
      <div className="min-w-0 text-sm">
        <p className="font-medium">Google Analytics answered with an error, so this is sample data.</p>
        <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{error}</p>
        {permission && (
          <p className="mt-2 text-muted-foreground">
            Add the service account&apos;s email as a <span className="text-foreground">Viewer</span> in GA4 → Admin → Property
            access management.
          </p>
        )}
      </div>
    </div>
  );
}

function Dashboard({ report, template, metric, onMetric }: { report: Ga4Report; template: TemplateId; metric: MetricId; onMetric: (m: MetricId) => void }) {
  const { current, previous } = report.totals;
  const dates = useMemo(() => report.trend.map((d) => new Date(`${d.date}T00:00:00`)), [report.trend]);
  const seriesOf = (id: MetricId) => report.trend.map((d, i) => ({ date: dates[i], value: d[id] }));
  const active = METRICS.find((m) => m.id === metric) ?? METRICS[1];
  const chartData = report.trend.map((d, i) => ({ date: dates[i], current: d[active.id], previous: d.previous?.[active.id] ?? 0 }));

  const funnel = useMemo(() => {
    const byName = new Map(report.events.map((e) => [e.name, e.users]));
    const steps = FUNNELS[template];
    const present = steps.filter((s) => byName.has(s.event)).map((s) => ({ ...s, users: byName.get(s.event) ?? 0 }));
    const missing = steps.filter((s) => !byName.has(s.event));
    return { present, missing };
  }, [report.events, template]);
  const compressed = funnel.present.length > 1 && funnel.present[0].users / Math.max(1, funnel.present.at(-1)!.users) > 40;
  const maxPage = Math.max(1, ...report.pages.map((p) => p.views));
  const totalChannelSessions = report.channels.reduce((s, c) => s + c.sessions, 0) || 1;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {METRICS.map((m, i) => (
          <KpiCard
            key={m.id}
            label={m.label}
            hint={m.hint}
            value={current[m.id]}
            format={m.format}
            change={change(current[m.id], previous[m.id])}
            series={seriesOf(m.id)}
            color={SERIES_COLORS[i % SERIES_COLORS.length]}
            active={metric === m.id}
            onSelect={() => onMetric(m.id)}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title={`${active.label}, day by day`}
          description="This period against the one before it. Click a card above to switch metric."
          action={
            <div className="hidden gap-4 sm:flex">
              <LegendDot color="var(--chart-1)" label="This period" />
              <LegendDot color="var(--chart-6)" label="Previous" />
            </div>
          }
        >
          <AreaChart key={`${active.id}-${report.days}-${report.source}`} data={chartData} aspectRatio="2.05 / 1" margin={{ left: 8, right: 8 }}>
            <Grid horizontal fadeHorizontal />
            <Area dataKey="previous" stroke="var(--chart-6)" fill="var(--chart-6)" fillOpacity={0.06} strokeWidth={1.5} dashArray="4 4" dashFromIndex={0} />
            <Area dataKey="current" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.22} strokeWidth={2.25} />
            <XAxis />
            <ChartTooltip
              rows={(p) => [
                { color: "var(--chart-1)", label: "This period", value: fmtMetric(Number(p.current), active.format) },
                { color: "var(--chart-6)", label: "Previous", value: fmtMetric(Number(p.previous), active.format) },
              ]}
            />
          </AreaChart>
          <p className="mt-3 text-xs text-muted-foreground">
            Average session: <span className="font-mono text-foreground">{fmtDuration(current.avgSessionDuration)}</span>
          </p>
        </Panel>

        <Panel title="Sessions by channel" description="GA4's default channel grouping, with key events per session">
          {report.channels.length ? (
            <div className="flex flex-col items-center gap-5">
              <RingChart
                key={`${report.days}-${report.source}`}
                data={report.channels.slice(0, 5).map((c, i) => ({
                  label: c.name,
                  value: c.sessions,
                  maxValue: report.channels[0].sessions,
                  color: SERIES_COLORS[i],
                }))}
                size={200}
                strokeWidth={11}
                ringGap={5}
              >
                {report.channels.slice(0, 5).map((c, i) => (
                  <Ring key={c.name} index={i} />
                ))}
                <RingCenter defaultLabel="Sessions" formatOptions={{ notation: "compact", maximumFractionDigits: 1 }} />
              </RingChart>
              <ul className="w-full space-y-2">
                {report.channels.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2 text-[13px]">
                    <span className="size-2 rounded-full" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} aria-hidden />
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="font-mono text-xs text-muted-foreground tabular">{fmtPercent(c.sessions / totalChannelSessions, 0)}</span>
                    <span className="w-14 text-right font-mono text-xs tabular" title="Key events per session">
                      {fmtPercent(c.sessions ? c.keyEvents / c.sessions : 0, 1)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty>No sessions in this period.</Empty>
          )}
        </Panel>
      </div>

      <Panel
        title="Funnel from GA4 events"
        description={`Users who triggered each recommended event, for a ${template === "ecommerce" ? "store" : template} funnel. Switch template in the top bar.`}
      >
        {funnel.present.length > 1 ? (
          <FunnelChart
            key={`${template}-${report.days}-${report.source}`}
            data={funnel.present.map((s) => ({
              label: s.label,
              value: compressed ? Math.sqrt(s.users) : s.users,
              displayValue: `${fmtNumber(s.users, { compact: true })} · ${fmtPercent(s.users / Math.max(1, funnel.present[0].users), s.users / funnel.present[0].users < 0.01 ? 2 : 0)}`,
            }))}
            orientation="horizontal"
            color="var(--chart-1)"
            layers={3}
            style={{ aspectRatio: "3.2 / 1" }}
            showPercentage={false}
            showValues
            showLabels
            formatValue={(v) => fmtNumber(v, { compact: true })}
            staggerDelay={0.06}
          />
        ) : (
          <Empty>Not enough of these events in GA4 yet to draw a funnel.</Empty>
        )}
        {funnel.missing.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Not tracked in this property:{" "}
            {funnel.missing.map((m, i) => (
              <span key={m.event}>
                {i > 0 && ", "}
                <code className="font-mono text-foreground">{m.event}</code>
              </span>
            ))}
            . Send them as GA4 recommended events to complete the funnel.
          </p>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Top pages" description="By views, with the users who saw each">
          {report.pages.length ? (
            <ul className="space-y-3">
              {report.pages.map((p) => (
                <li key={p.path} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1">
                  <span className="truncate font-mono text-[13px]" title={p.path}>
                    {p.path}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground tabular">
                    {fmtNumber(p.views, { compact: true })} views · {fmtNumber(p.users, { compact: true })} users
                  </span>
                  <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-chart-1" style={{ width: `${(p.views / maxPage) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No page views in this period.</Empty>
          )}
        </Panel>

        <Panel title="Events" description="Every event GA4 recorded, with the users who triggered it">
          <div className="max-h-[360px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b text-left font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                  <th className="py-2 font-normal">Event</th>
                  <th className="py-2 text-right font-normal">Count</th>
                  <th className="py-2 text-right font-normal">Users</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {report.events.map((e) => {
                  const inFunnel = FUNNELS[template].some((s) => s.event === e.name);
                  return (
                    <tr key={e.name} className="border-b border-dashed border-foreground/10 last:border-0">
                      <td className="py-2">
                        <span className={cn("inline-flex items-center gap-1.5 font-mono text-[13px]", inFunnel && "text-foreground")}>
                          {inFunnel && <CheckCircle2 className="size-3.5 text-signal" aria-label="In the funnel" />}
                          {e.name}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono text-xs">{fmtNumber(e.count)}</td>
                      <td className="py-2 text-right font-mono text-xs text-muted-foreground">{fmtNumber(e.users)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{children}</p>;
}
