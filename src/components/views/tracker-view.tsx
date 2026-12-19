"use client";

import { ArrowRight, Check, Copy, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { canReadEvents } from "@/lib/live/access-client";
import { toast } from "sonner";
import { ThinkingOrb } from "thinking-orbs";
import { LiveLine, LiveLineChart, LiveXAxis, LiveYAxis } from "@/components/charts";
import { LiveFeed } from "@/components/dashboard/live-feed";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/hooks/use-dataset";
import { fmtNumber } from "@/lib/format";
import { setWorkspace, useWorkspace } from "@/lib/store";
import { LockedNotice } from "@/components/shell/access";

interface Summary {
  total: number;
  sessions: number;
  visitors: number;
  byName: { name: string; count: number }[];
  storage: "memory" | "turso";
}

export function TrackerView() {
  const { t } = useDataset();
  // Children of AppShell only render after hydration, so window is available.
  const origin = typeof window === "undefined" ? "https://your-signalflow.app" : window.location.origin;
  const [summary, setSummary] = useState<Summary | null>(null);
  const [points, setPoints] = useState<{ time: number; value: number }[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let alive = true;
    let lastTotal: number | null = null;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/events?since=" + Date.now(), { cache: "no-store" });
        if (res.status === 401) {
          if (alive) setLocked(true);
          return;
        }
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
    let id: number | undefined;
    canReadEvents().then((ok) => {
      if (!alive) return;
      if (!ok) return setLocked(true);
      poll();
      id = window.setInterval(poll, 2000);
    });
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
        eyebrow="Tracker setup · real data"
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
          <SitesPanel />
          {locked && <LockedNotice what="Collected event data" />}
          <HealthPanel />
          <Panel title="Collector status">
            <dl className="grid grid-cols-3 gap-3">
              <Stat label="Events" value={summary ? fmtNumber(summary.total) : "—"} />
              <Stat label="Sessions" value={summary ? fmtNumber(summary.sessions) : "—"} />
              <Stat label="Visitors" value={summary ? fmtNumber(summary.visitors) : "—"} />
            </dl>
            {summary && <p className="mt-4 text-xs text-muted-foreground">
              Storage:{" "}
              <span className="font-mono text-foreground">
                {summary?.storage === "turso" ? "Turso (events table)" : "in-memory buffer"}
              </span>
              {summary?.storage !== "turso" && " · set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to persist."}
            </p>}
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

interface SiteSummary {
  site: string;
  events: number;
  sessions: number;
  lastSeen: number;
}

/** Step 3: turn a tracked site into the dashboards' data source. */
function SitesPanel() {
  const ws = useWorkspace();
  const router = useRouter();
  const [sites, setSites] = useState<SiteSummary[] | null>(null);
  const [sitesLocked, setSitesLocked] = useState(false);
  const active = ws.source.kind === "live" ? ws.source.site : null;

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/sites", { cache: "no-store" })
        .then((r) => {
          if (r.status === 401) {
            if (alive) setSitesLocked(true);
            return { sites: [] };
          }
          return r.json();
        })
        .then((j: { sites: SiteSummary[] }) => alive && setSites(j.sites))
        .catch(() => alive && setSites([]));
    let id: number | undefined;
    canReadEvents().then((ok) => {
      if (!alive) return;
      if (!ok) {
        setSitesLocked(true);
        setSites([]);
        return;
      }
      load();
      id = window.setInterval(load, 10_000);
    });
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return (
    <Panel title="3. See it in your dashboards" description="Overview, Funnels and Campaigns switch from sample data to this site's real visits">
      {sites === null ? (
        <p className="text-sm text-muted-foreground">Looking for tracked sites…</p>
      ) : sitesLocked ? (
        <p className="text-sm text-muted-foreground">Tracked sites are private on this deployment. Unlock them at /access to choose one.</p>
      ) : sites.length === 0 ? (
        <p className="text-sm text-muted-foreground">No site has sent events yet. Install the snippet, then reload this page.</p>
      ) : (
        <ul className="space-y-2">
          {sites.slice(0, 5).map((s) => (
            <li key={s.site} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-sm">{s.site}</p>
                <p className="text-xs text-muted-foreground">
                  {fmtNumber(s.sessions)} visits · {fmtNumber(s.events)} events
                </p>
              </div>
              {active === s.site ? (
                <Button size="sm" variant="outline" onClick={() => router.push("/overview")}>
                  Open dashboards <ArrowRight data-icon="inline-end" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setWorkspace({ source: { kind: "live", site: s.site } });
                    toast.success(`Dashboards now show ${s.site}`, { description: "Switch back any time from the data source menu in the top bar." });
                    router.push("/overview");
                  }}
                >
                  Use in dashboards
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

interface HealthInfo {
  storage: "memory" | "turso";
  database: "ok" | "error" | "not-configured";
  latencyMs?: number;
  error?: string;
  instance: string;
  retentionDays: number;
  previous?: { instance: string; at: number } | null;
  access: "public" | "open-dev" | "key" | "unconfigured";
}

const ACCESS_LABEL: Record<HealthInfo["access"], string> = {
  public: "public reads (SIGNALFLOW_PUBLIC_READ)",
  "open-dev": "open (development)",
  key: "access key required",
  unconfigured: "locked: no access key set",
};

/** Storage connection, persistence and access mode, from /api/health. */
function HealthPanel() {
  const [h, setH] = useState<HealthInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const load = () =>
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then(setH)
      .catch(() => undefined);
  const check = () => {
    setChecking(true);
    load().finally(() => setChecking(false));
  };
  useEffect(() => {
    load();
  }, []);

  const persisted = h?.previous && h.previous.instance !== h.instance;
  return (
    <Panel
      title="Storage and access"
      description="Live check of the database this deployment writes to"
      action={
        <Button size="sm" variant="ghost" onClick={check} disabled={checking}>
          {checking ? "Checking…" : "Check again"}
        </Button>
      }
    >
      {!h ? (
        <p className="text-sm text-muted-foreground">Checking…</p>
      ) : (
        <dl className="space-y-2 text-xs">
          <Row label="Database">
            {h.database === "ok" ? `Turso connected · ${h.latencyMs} ms` : h.database === "error" ? `Turso error: ${h.error}` : "Not configured: memory only"}
          </Row>
          <Row label="Persistence">
            {h.database !== "ok"
              ? "Events are lost on restart and not shared between server instances"
              : persisted
                ? `Confirmed: last write came from instance ${h.previous!.instance}, ${new Date(h.previous!.at).toLocaleString()}`
                : "Writes succeed; check again later (or after a redeploy) to see another instance's write"}
          </Row>
          <Row label="Retention">{h.retentionDays} days</Row>
          <Row label="Reads">{ACCESS_LABEL[h.access]}</Row>
          <Row label="This instance">{h.instance}</Row>
        </dl>
      )}
    </Panel>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono break-words">{children}</dd>
    </div>
  );
}
