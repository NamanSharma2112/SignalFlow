"use client";

import { AlertTriangle, Check, ChevronDown, Database, Radio, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { canReadEvents } from "@/lib/live/access-client";
import { ThinkingOrb } from "thinking-orbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDataset } from "@/hooks/use-dataset";
import { fmtNumber } from "@/lib/format";
import { refreshLive } from "@/lib/live/client";
import { setWorkspace, useWorkspace } from "@/lib/store";
import { cn } from "@/lib/utils";

interface SiteSummary {
  site: string;
  events: number;
  sessions: number;
  lastSeen: number;
}

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

/** Top-bar switch between generated sample data and a tracked site's real data. */
export function DataSourcePicker() {
  const ws = useWorkspace();
  const [open, setOpen] = useState(false);
  const [sites, setSites] = useState<{ sites: SiteSummary[]; storage: string; locked?: boolean } | null>(null);
  const [typed, setTyped] = useState("");
  const live = ws.source.kind === "live" ? ws.source.site : null;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    canReadEvents()
      .then((ok) => (ok ? fetch("/api/sites", { cache: "no-store" }) : null))
      .then((r) => (!r || r.status === 401 ? { sites: [], storage: "memory", locked: true } : r.json()))
      .then((j) => alive && setSites(j))
      .catch(() => alive && setSites({ sites: [], storage: "memory" }));
    return () => {
      alive = false;
    };
  }, [open]);

  const choose = (site: string | null) => {
    setWorkspace({ source: site ? { kind: "live", site } : { kind: "sample" } });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("gap-1.5 font-normal", live ? "border-chart-positive/50" : "border-dashed text-muted-foreground")}
          aria-label={live ? `Data source: live, ${live}` : "Data source: sample data"}
        >
          <span className={cn("size-1.5 rounded-full", live ? "bg-chart-positive" : "bg-chart-5")} aria-hidden />
          <span className="max-w-[9rem] truncate">{live ? `Live · ${live}` : "Demo data"}</span>
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="border-b p-3">
          <p className="text-sm font-medium">Where the numbers come from</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pick a site running the tracker to see its real visits, funnel and campaigns.
          </p>
        </div>
        <ul className="max-h-64 overflow-y-auto p-1" role="listbox" aria-label="Data source">
          <Option selected={!live} onClick={() => choose(null)} icon={<Database className="size-4" />} title="Demo workspace" detail="Synthetic dataset, for exploring the product" />
          {sites === null ? (
            <li className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <ThinkingOrb state="searching" size={20} aria-label="Loading sites" /> Looking for tracked sites…
            </li>
          ) : (
            sites.sites.map((s) => (
              <Option
                key={s.site}
                selected={live === s.site}
                onClick={() => choose(s.site)}
                icon={<Radio className="size-4 text-chart-positive" />}
                title={s.site}
                detail={`${fmtNumber(s.sessions)} visits · ${fmtNumber(s.events)} events · last ${ago(s.lastSeen)}`}
              />
            ))
          )}
          {sites?.locked && (
            <li className="px-3 py-2 text-xs text-muted-foreground">
              Tracked sites are private.{" "}
              <Link href="/access" className="underline underline-offset-2" onClick={() => setOpen(false)}>
                Enter the access key
              </Link>{" "}
              to list them.
            </li>
          )}
          {sites && !sites.locked && sites.sites.length === 0 && (
            <li className="px-3 py-2 text-xs text-muted-foreground">
              No site has sent events yet.{" "}
              <Link href="/tracker" className="underline underline-offset-2" onClick={() => setOpen(false)}>
                Install the tracker
              </Link>
              .
            </li>
          )}
        </ul>
        <form
          className="flex gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const v = typed.trim();
            if (v) choose(v);
          }}
        >
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type a data-site id" className="h-8 text-xs" aria-label="Site id" />
          <Button size="sm" type="submit" disabled={!typed.trim()}>
            Use
          </Button>
        </form>
        {sites?.storage === "memory" && !sites.locked && (
          <p className="border-t px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            Events are kept in server memory until a Turso database is connected, so history resets on restart.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Option({ selected, onClick, icon, title, detail }: { selected: boolean; onClick: () => void; icon: React.ReactNode; title: string; detail: string }) {
  return (
    <li>
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-accent"
      >
        <span className="text-muted-foreground">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{title}</span>
          <span className="block truncate text-xs text-muted-foreground">{detail}</span>
        </span>
        {selected && <Check className="size-4" />}
      </button>
    </li>
  );
}

/** Shown above dashboard pages in live mode: what the numbers cover, and what they can't. */
export function LiveBanner() {
  const { live, t } = useDataset();
  if (!live) {
    return (
      <Bar tone="demo">
        <span className="shrink-0 rounded border border-dashed border-foreground/25 px-1.5 py-px font-mono text-[10px] font-semibold tracking-wide text-foreground">
          DEMO DATA
        </span>
        <span>
          <b>{t.label} workspace</b> · last 30 days · synthetic dataset. These numbers are generated, not from a real site.{" "}
          <Link href="/tracker" className="underline underline-offset-2">
            Connect your website
          </Link>{" "}
          or{" "}
          <Link href="/analytics" className="underline underline-offset-2">
            Google Analytics
          </Link>{" "}
          to see your own.
        </span>
      </Bar>
    );
  }
  const { state, site } = live;
  const data = state.data;

  if (!data) {
    return (
      <Bar>
        {state.status === "error" ? (
          <>
            <AlertTriangle className="size-4 text-destructive" /> Couldn&apos;t load live data for <b>{site}</b>: {state.error}
          </>
        ) : (
          <>
            <ThinkingOrb state="connecting" size={20} aria-label="Loading" /> Loading live data for <b>{site}</b>…
          </>
        )}
      </Bar>
    );
  }

  const missing = data.unmeasured.filter((u) => u.filledFrom === "none");
  const filled = data.unmeasured.find((u) => u.filledFrom === "next");
  return (
    <Bar>
      <span className="shrink-0 rounded border border-chart-positive/40 px-1.5 py-px font-mono text-[10px] font-semibold tracking-wide text-foreground">
        CONNECTED · WEBSITE TRACKING
      </span>
      <span>
        Live from <b>{site}</b>: {fmtNumber(data.sessions)} visits, {fmtNumber(data.events)} events
        {data.lastEventAt ? `, last ${ago(data.lastEventAt)}` : ""}.
        {data.events === 0 && (
          <>
            {" "}
            Nothing received yet:{" "}
            <Link href="/tracker" className="underline underline-offset-2">
              check the tracker
            </Link>
            .
          </>
        )}
        {filled && ` ${filled.label} (impressions) can't be seen from a website, so the funnel starts at visits.`}
        {missing.length > 0 && (
          <>
            {" "}
            Not tracked yet:{" "}
            {missing.map((m, i) => (
              <span key={m.id}>
                {i > 0 && ", "}
                <code className="font-mono text-[11px]">{m.event}</code>
              </span>
            ))}{" "}
            (send with <code className="font-mono text-[11px]">signalflow.track()</code> to fill {missing.length > 1 ? "those stages" : "that stage"}).
          </>
        )}
        {data.storage === "memory" && " Stored in memory only: connect Turso to keep history."}
        {data.truncated && " Very busy site: only the most recent 300k events are included."}
        {t.channels.length > 0 && data.events > 0 && " Ad spend isn't known, so cost metrics are blank."}
      </span>
      <Button variant="ghost" size="icon-sm" className="ml-auto shrink-0" onClick={refreshLive} aria-label="Refresh live data">
        <RefreshCw />
      </Button>
    </Bar>
  );
}

function Bar({ children, tone = "live" }: { children: React.ReactNode; tone?: "live" | "demo" }) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-4 md:px-8" role="status">
      <div
        className={cn(
          "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed text-muted-foreground [&_b]:font-medium [&_b]:text-foreground",
          tone === "demo" ? "border-dashed border-foreground/20 bg-muted/40" : "border-chart-positive/30 bg-chart-positive/5",
        )}
      >
        {children}
      </div>
    </div>
  );
}
