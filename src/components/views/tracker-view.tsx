"use client";

import { Check, Copy, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ThinkingOrb } from "thinking-orbs";
import { LiveLine, LiveLineChart, LiveXAxis, LiveYAxis } from "@/components/charts";
import { LiveFeed } from "@/components/dashboard/live-feed";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/hooks/use-dataset";
import { fmtNumber } from "@/lib/format";

interface Summary {
  total: number;
  sessions: number;
  visitors: number;
  byName: { name: string; count: number }[];
  storage: "memory" | "supabase";
}

export function TrackerView() {
  const { t } = useDataset();
  // Children of AppShell only render after hydration, so window is available.
  const origin = typeof window === "undefined" ? "https://your-signalflow.app" : window.location.origin;
  const [summary, setSummary] = useState<Summary | null>(null);
  const [points, setPoints] = useState<{ time: number; value: number }[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let lastTotal: number | null = null;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/events?since=" + Date.now(), { cache: "no-store" });
        const json = (await res.json()) as { summary: Summary };
        if (!alive) return;
        setSummary(json.summary);
        const delta = lastTotal === null ? 0 : Math.max(0, json.summary.total - lastTotal);
        lastTotal = json.summary.total;
        const time = Date.now() / 1000;
        setPoints((p) => [...p, { time, value: delta }].slice(-120));
      } catch {
        // ignore
      }
    };
    poll();
    const id = window.setInterval(poll, 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const snippet = `<script src="${origin}/sf.js" data-site="my-site" defer></script>`;
  const custom = `// Anywhere after the script has loaded
signalflow.track("${t.funnel[2]?.event ?? "lead_submitted"}", { plan: "pro" });

<!-- Or without JavaScript -->
<button data-sf-event="${t.funnel[1]?.event ?? "cta_clicked"}" data-sf-prop-location="hero">
  Get started
</button>`;

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1500);
  }

  function sendTest() {
    if (!window.signalflow) {
      toast.error("Tracker not loaded yet", { description: "Ad blockers can block analytics scripts." });
      return;
    }
    const ev = t.funnel[Math.min(2, t.funnel.length - 1)].event;
    window.signalflow.track(ev, { source: "tracker-test" });
    toast.success(`Sent “${ev}”`, { description: "Watch it arrive in the live stream." });
  }

  const latest = points[points.length - 1]?.value ?? 0;

  return (
    <Page>
      <PageHeader
        eyebrow="Website tracker · real data"
        title="One script tag. Real events."
        description="A 2 KB, cookie-free tracker. Pageviews, SPA navigations and UTM parameters are captured automatically; custom events map onto your funnel stages."
        actions={
          <Button size="sm" onClick={sendTest} data-sf-event="tracker_test_clicked">
            <Send data-icon="inline-start" /> Send test event
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <Panel title="1. Install" description="Paste before </head> on every page">
            <CodeBlock code={snippet} copied={copied === "snippet"} onCopy={() => copy(snippet, "snippet")} />
          </Panel>
          <Panel title="2. Track what matters" description={`Funnel events for the ${t.label} template: ${t.funnel.map((s) => s.event).join(" → ")}`}>
            <CodeBlock code={custom} copied={copied === "custom"} onCopy={() => copy(custom, "custom")} />
          </Panel>
          <Panel title="Events per 2 seconds" description="This app tracks itself, so browsing SignalFlow generates real events">
            <div>
              <LiveLineChart data={points} value={latest} window={120} style={{ height: 220 }} margin={{ left: 36, right: 48 }}>
                <LiveLine dataKey="value" stroke="var(--chart-1)" fill pulse />
                <LiveXAxis />
                <LiveYAxis />
              </LiveLineChart>
            </div>
          </Panel>
        </div>

        <div className="space-y-4 xl:col-span-2">
          <Panel title="Collector status">
            <dl className="grid grid-cols-3 gap-3">
              <Stat label="Events" value={summary ? fmtNumber(summary.total) : "—"} />
              <Stat label="Sessions" value={summary ? fmtNumber(summary.sessions) : "—"} />
              <Stat label="Visitors" value={summary ? fmtNumber(summary.visitors) : "—"} />
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Storage:{" "}
              <span className="font-mono text-foreground">
                {summary?.storage === "supabase" ? "Supabase (events table)" : "in-memory buffer"}
              </span>
              {summary?.storage !== "supabase" && " · set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to persist."}
            </p>
            {!!summary?.byName.length && (
              <ul className="mt-4 space-y-1.5 border-t pt-4">
                {summary.byName.slice(0, 6).map((e) => (
                  <li key={e.name} className="flex justify-between font-mono text-xs">
                    <span>{e.name}</span>
                    <span className="text-muted-foreground tabular">{e.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Live stream" description="Real events only" bodyClassName="pt-3">
            <LiveFeed key={t.id} t={t} max={8} sample={false} />
            {!summary?.total && (
              <p role="status" className="flex items-center justify-center gap-2 px-2 py-6 text-sm text-muted-foreground">
                <ThinkingOrb state="listening" size={20} aria-label="Listening for events" />
                Waiting for the first event… try “Send test event”.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-heading text-3xl leading-none tabular">{value}</dd>
    </div>
  );
}

function CodeBlock({ code, copied, onCopy }: { code: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="relative rounded-lg border bg-muted/40">
      <pre className="overflow-x-auto p-4 pr-12 font-mono text-[12px] leading-relaxed">
        <code>{code}</code>
      </pre>
      <Button variant="ghost" size="icon-sm" className="absolute top-2 right-2" onClick={onCopy} aria-label="Copy code">
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}
