"use client";

import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { SankeyChart, SankeyLink, SankeyNode, SankeyTooltip } from "@/components/charts";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDataset } from "@/hooks/use-dataset";
import { attributionFlow, campaigns, channelStats } from "@/lib/data";
import { fmtCurrency, fmtNumber, fmtPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CampaignsView() {
  const { t, current, days, live } = useDataset();
  const liveData = live?.state.data ?? null;
  const list = useMemo(() => (live ? (liveData?.campaigns ?? []) : campaigns(t, current)), [live, liveData, t, current]);
  const flow = useMemo(() => (live ? (liveData?.flow ?? { nodes: [], links: [] }) : attributionFlow(t, current)), [live, liveData, t, current]);
  const channels = useMemo(() => channelStats(t, current), [t, current]);
  const maxTop = Math.max(1, ...channels.map((c) => c.stages[0]));
  const maxConv = Math.max(0, ...channels.map((c) => c.stages[c.stages.length - 1]));
  const resultLabel = t.id === "business" ? "Enquiries" : t.conversionLabel;
  const resultIdx = t.id === "business" ? 2 : t.funnel.length - 1;

  return (
    <Page>
      <PageHeader
        eyebrow={`Campaigns · last ${days} days`}
        title="Which channels bring results, not just clicks?"
        description="Every campaign gets UTM parameters, so visits, leads and conversions are attributed to the channel and creative that earned them."
      />

      <Panel title="Clicks vs. results by channel" description={`Share of traffic against share of ${resultLabel.toLowerCase()} — the gap is the story`}>
        <ul className="space-y-4">
          {channels.length === 0 && <Empty>No visits in this range yet.</Empty>}
          {channels.map((c) => {
            const res = c.stages[resultIdx];
            const maxRes = Math.max(...channels.map((x) => x.stages[resultIdx]));
            return (
              <li key={c.id} className="grid grid-cols-[110px_1fr] items-center gap-4 md:grid-cols-[170px_1fr_160px]">
                <span className="truncate text-[13px]">{c.label}</span>
                <div className="space-y-1">
                  <Bar value={c.stages[0] / maxTop} color="var(--chart-6)" label={`${fmtNumber(c.stages[0], { compact: true })} ${t.trafficLabel.toLowerCase()}`} />
                  <Bar value={res / Math.max(1, maxRes)} color="var(--chart-1)" label={`${fmtNumber(res)} ${resultLabel.toLowerCase()}`} />
                </div>
                <span className="hidden text-right font-mono text-xs text-muted-foreground tabular md:block">
                  {c.spend ? `${fmtCurrency(c.spend / Math.max(1, res))} / result` : "Organic"}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="sr-only">Max conversions {maxConv}</p>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="Attribution flow" description="Channel → landing page → outcome. Hover a band for volume.">
          {flow.links.length ? (
            <SankeyChart key={`${t.id}-${live ? "live" : "sample"}`} data={flow} aspectRatio="16 / 9" nodeWidth={10} nodePadding={18}>
              <SankeyLink />
              <SankeyNode />
              <SankeyTooltip />
            </SankeyChart>
          ) : (
            <Empty>No visits in this range yet. Once the tracker sees traffic, this shows where it came from and where it went.</Empty>
          )}
        </Panel>
        <UtmBuilder className="xl:col-span-2" />
      </div>

      <Panel
        title="Campaigns"
        description={live ? `Every utm_campaign seen on ${live.site} · spend isn't tracked, so cost columns stay empty` : "Sample campaigns · tracked by utm_campaign"}
        bodyClassName="px-0 pb-2"
      >
        {list.length === 0 && (
          <Empty>No visits with a utm_campaign tag in this range. Build a tagged link below, share it, and the campaign appears here.</Empty>
        )}
        <div className={cn("overflow-x-auto", list.length === 0 && "hidden")}>
          <table className="w-full min-w-[820px] text-[13px]">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-5 py-2 font-normal">Campaign</th>
                <th className="px-3 py-2 font-normal">UTM</th>
                <th className="px-3 py-2 text-right font-normal">Spend</th>
                <th className="px-3 py-2 text-right font-normal">Clicks</th>
                <th className="px-3 py-2 text-right font-normal">Visits</th>
                <th className="px-3 py-2 text-right font-normal">{t.conversionLabel}</th>
                <th className="px-3 py-2 text-right font-normal">Conv. rate</th>
                <th className="px-5 py-2 text-right font-normal">{t.id === "creator" ? "Value" : "Cost / result"}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b last:border-0 hover:bg-accent/40">
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          c.status === "Live" ? "bg-chart-positive" : c.status === "Paused" ? "bg-chart-5" : "bg-chart-6",
                        )}
                        aria-hidden
                      />
                      <span className="font-medium">{c.name}</span>
                      <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-muted-foreground">{c.status}</Badge>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">
                    {c.utm.source} / {c.utm.medium}
                  </td>
                  <Td v={c.spend ? fmtCurrency(c.spend) : "—"} />
                  <Td v={fmtNumber(c.clicks)} />
                  <Td v={fmtNumber(c.visits)} />
                  <Td v={fmtNumber(c.conversions)} strong />
                  <Td v={fmtPercent(c.conversions / Math.max(1, c.visits), 2)} />
                  <Td v={t.id === "creator" ? fmtCurrency(c.revenue) : c.spend && c.conversions ? fmtCurrency(c.spend / c.conversions) : "—"} last />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </Page>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-6 text-sm text-muted-foreground">{children}</p>;
}

function Bar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out-expo)]"
          style={{ transform: `scaleX(${Math.max(0.01, value)})`, background: color }}
        />
      </div>
      <span className="w-32 truncate font-mono text-[11px] text-muted-foreground tabular">{label}</span>
    </div>
  );
}

function Td({ v, strong, last }: { v: string; strong?: boolean; last?: boolean }) {
  return (
    <td className={cn("px-3 py-2.5 text-right font-mono text-xs tabular", last && "pr-5", strong ? "text-foreground" : "text-muted-foreground")}>
      {v}
    </td>
  );
}

function UtmBuilder({ className }: { className?: string }) {
  const [url, setUrl] = useState("https://example.com/spring-offer");
  const [source, setSource] = useState("instagram");
  const [medium, setMedium] = useState("paid_social");
  const [campaign, setCampaign] = useState("spring_launch");
  const [content, setContent] = useState("reel_a");
  const [copied, setCopied] = useState(false);

  let built = "";
  let valid = true;
  try {
    const u = new URL(url);
    const set = (k: string, v: string) => v.trim() && u.searchParams.set(k, v.trim().toLowerCase().replace(/\s+/g, "_"));
    set("utm_source", source);
    set("utm_medium", medium);
    set("utm_campaign", campaign);
    set("utm_content", content);
    built = u.toString();
  } catch {
    valid = false;
  }

  async function copy() {
    if (!valid) return;
    await navigator.clipboard.writeText(built);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <Panel className={className} title="UTM link builder" description="Tag every link so SignalFlow can attribute results">
      <div className="grid gap-3">
        <Field label="Destination URL" value={url} onChange={setUrl} invalid={!valid} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Source" value={source} onChange={setSource} />
          <Field label="Medium" value={medium} onChange={setMedium} />
          <Field label="Campaign" value={campaign} onChange={setCampaign} />
          <Field label="Content" value={content} onChange={setContent} />
        </div>
        <div className="mt-1 rounded-lg border bg-muted/50 p-3 font-mono text-[11px] leading-relaxed break-all text-muted-foreground">
          {valid ? built : "Enter a full URL including https://"}
        </div>
        <Button onClick={copy} disabled={!valid} className="w-full" data-sf-event="utm_copied">
          {/* Icon swap: both states animate together so the button reads as one control changing. */}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={copied ? "copied" : "copy"}
              initial={{ opacity: 0, scale: 0.9, filter: "blur(2px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.9, filter: "blur(2px)" }}
              transition={{ type: "spring", duration: 0.25, bounce: 0 }}
              className="inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Copied" : "Copy tracked link"}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>
    </Panel>
  );
}

function Field({ label, value, onChange, invalid }: { label: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const id = `utm-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} className="h-8 font-mono text-xs" />
    </div>
  );
}
