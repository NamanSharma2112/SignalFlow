"use client";

import {
  AlertTriangle,
  Bug,
  Check,
  CircleDashed,
  CreditCard,
  Eye,
  Play,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Truck,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CATALOG,
  ECOM_FLOW,
  FAULTS,
  GTM_TAGS,
  GTM_TRIGGERS,
  GTM_VARIABLES,
  REQUIRED_PARAMS,
  buildEcommerce,
  dataLayerPushes,
  type CartLine,
  type EcomEvent,
  type Ecommerce,
  type Fault,
} from "@/lib/ga4-ecommerce";
import { useWorkspace } from "@/lib/store";
import { RULES, audit, eventStatus, retest, validate, type EventStatus, type QaEvent, type ResolutionState, type RuleId } from "@/lib/tracking-qa";
import { cn } from "@/lib/utils";

const LAB_SITE = "signalflow-lab";

interface ApiEvent extends QaEvent {
  site: string;
  visitor: string;
  path: string;
  title: string;
  referrer: string;
  utm: Record<string, string>;
  screen: string;
  lang: string;
  country: string;
  props: Record<string, string | number | boolean>;
  redacted?: string[];
}

const STEP_META: Record<EcomEvent, { label: string; icon: LucideIcon; path: string }> = {
  view_item: { label: "View item", icon: Eye, path: "/product/modern-table-lamp" },
  add_to_cart: { label: "Add to cart", icon: ShoppingCart, path: "/product/modern-table-lamp" },
  begin_checkout: { label: "Begin checkout", icon: CreditCard, path: "/cart" },
  add_shipping_info: { label: "Add shipping info", icon: Truck, path: "/checkout/shipping" },
  add_payment_info: { label: "Add payment info", icon: Wallet, path: "/checkout/payment" },
  purchase: { label: "Purchase", icon: Check, path: "/checkout/complete" },
};

const ARRIVALS = [
  { id: "google", label: "Google Ads", utm: { source: "google", medium: "cpc", campaign: "festive_sale" } },
  { id: "instagram", label: "Instagram ad", utm: { source: "instagram", medium: "paid_social", campaign: "winter_drop" } },
  { id: "direct", label: "Direct", utm: {} as Record<string, string> },
] as const;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function useLabVisitor() {
  const [id] = useState(() => {
    const k = "signalflow:lab-visitor";
    const v = window.localStorage.getItem(k) ?? uid();
    window.localStorage.setItem(k, v);
    return v;
  });
  return id;
}

type DataLayerEntry = { at: number; push: unknown; sent: boolean };

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export function LabView() {
  const ws = useWorkspace();
  const visitor = useLabVisitor();
  const liveSite = ws.source.kind === "live" ? ws.source.site : null;
  const [source, setSource] = useState<"lab" | "site">("lab");
  const site = source === "site" && liveSite ? liveSite : LAB_SITE;

  /* ---------------- demo shop state ---------------- */
  const [session, setSession] = useState(uid);
  const [arrival, setArrival] = useState<(typeof ARRIVALS)[number]["id"]>("google");
  const [cart, setCart] = useState<CartLine[]>([{ item_id: "LAMP_001", quantity: 1 }]);
  const [faults, setFaults] = useState<Set<Fault>>(new Set());
  const [dl, setDl] = useState<DataLayerEntry[]>([]);
  const [running, setRunning] = useState(false);

  const send = useCallback(
    async (name: EcomEvent) => {
      const ecommerce = buildEcommerce(name, cart, { faults });
      const pushes = dataLayerPushes(name, ecommerce);
      // A broken tag: the push happens but nothing reaches the collector.
      const sent = !(faults.has("skip-checkout") && name === "begin_checkout");
      window.dataLayer = window.dataLayer || [];
      if (sent) for (const p of pushes) window.dataLayer.push(p);
      const at = Date.now();
      setDl((d) => [...pushes.map((push) => ({ at, push, sent })), ...d].slice(0, 60));
      if (!sent) return;
      const base = ARRIVALS.find((a) => a.id === arrival)!.utm;
      const utm: Record<string, string> = { ...base };
      if (faults.has("untagged-campaign")) delete utm.campaign;
      const body = {
        site: LAB_SITE,
        name,
        visitor,
        session,
        path: STEP_META[name].path,
        title: "Lumen & Oak (demo store)",
        referrer: "",
        utm,
        screen: window.innerWidth < 768 ? "Mobile" : "Desktop",
        lang: navigator.language,
        props: {},
        ts: at,
        ecommerce,
      };
      try {
        const res = await fetch("/api/collect", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain" } });
        if (!res.ok) toast.error(`Collector answered ${res.status}`, { description: await res.text() });
      } catch {
        toast.error("Couldn't reach the collector");
      }
    },
    [arrival, cart, faults, session, visitor],
  );

  async function runJourney() {
    setRunning(true);
    for (const step of ECOM_FLOW) {
      await send(step);
      await new Promise((r) => setTimeout(r, 350));
    }
    setRunning(false);
  }

  function newSession() {
    setSession(uid());
    toast.message("New session started", { description: "UTM tags and the event sequence start over." });
  }

  /* ---------------- events from the collector ---------------- */
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [storage, setStorage] = useState<"memory" | "turso" | null>(null);
  const [cutoff, setCutoff] = useState(0);
  const lastSeen = useRef(0);

  useEffect(() => {
    let alive = true;
    lastSeen.current = 0;
    const q = new URLSearchParams({ site });
    if (site === LAB_SITE) q.set("visitor", visitor);
    const poll = async () => {
      if (document.hidden) return;
      try {
        q.set("since", String(lastSeen.current));
        const res = await fetch("/api/events?" + q.toString(), { cache: "no-store" });
        const json = (await res.json()) as { events: ApiEvent[]; summary: { storage: "memory" | "turso" } };
        if (!alive) return;
        setStorage(json.summary.storage);
        if (!json.events.length) return;
        lastSeen.current = Math.max(lastSeen.current, ...json.events.map((e) => e.receivedAt));
        setEvents((prev) => {
          const byId = new Map(prev.map((e) => [e.id, e]));
          for (const e of json.events) byId.set(e.id, e);
          return [...byId.values()].sort((a, b) => b.receivedAt - a.receivedAt).slice(0, 300);
        });
      } catch {
        // keep polling
      }
    };
    poll();
    const id = window.setInterval(poll, 1500);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [site, visitor]);

  const shown = useMemo(() => events.filter((e) => e.site === site && e.receivedAt > cutoff), [events, site, cutoff]);
  const issues = useMemo(() => validate(shown), [shown]);
  const statusOf = useMemo(() => eventStatus(issues), [issues]);
  const results = useMemo(() => audit(shown, issues), [shown, issues]);

  /* ---------------- resolve and retest ---------------- */
  const [resolved, setResolved] = useState<Partial<Record<RuleId, { at: number; state: ResolutionState; checked: number; failed: number }>>>({});

  function resolve(rule: RuleId) {
    setResolved((r) => ({ ...r, [rule]: { at: Date.now(), state: "awaiting-retest", checked: 0, failed: 0 } }));
    toast.message("Marked as resolved", { description: "Send new events, then retest to confirm the fix." });
  }
  function runRetest(rule: RuleId) {
    const r = resolved[rule];
    if (!r) return;
    const out = retest(rule, shown, r.at);
    setResolved((x) => ({ ...x, [rule]: { ...r, ...out } }));
    const label = RULES.find((x) => x.id === rule)!.label;
    if (out.state === "verified") toast.success("Fix verified", { description: `${label}: ${out.checked} new event(s) checked, none failed.` });
    else if (out.state === "regressed") toast.error("Still failing", { description: `${out.failed} of ${out.checked} new event(s) break this rule.` });
    else toast.message("Nothing to retest yet", { description: "No new events this rule applies to since you resolved it." });
  }
  function reopen(rule: RuleId) {
    setResolved(({ [rule]: _drop, ...rest }) => rest);
  }

  const effective = results.map((r) => {
    const res = resolved[r.rule.id];
    const state: "pass" | "fail" | "not-tested" | "resolved" =
      !res ? r.status : res.state === "verified" ? "pass" : res.state === "regressed" ? "fail" : "resolved";
    return { ...r, res, state };
  });
  const tested = effective.filter((r) => r.state !== "not-tested");
  const passed = tested.filter((r) => r.state === "pass").length;

  const [selected, setSelected] = useState<string | null>(null);
  const sel = shown.find((e) => e.id === selected) ?? null;

  return (
    <Page>
      <PageHeader
        eyebrow="Measurement lab · GA4 ecommerce · tracking QA"
        title="Instrument, inspect, validate."
        description="A demo store sends the GA4 recommended ecommerce events through a GTM-style dataLayer and into SignalFlow's collector. Every event is inspected and checked against the tracking plan as it arrives."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StorageBadge storage={storage} />
            <Button size="sm" variant="outline" asChild>
              <Link href="/tracker">Install on your site</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* ---------------- Demo store ---------------- */}
        <div className="space-y-4">
          <Panel
            title="Demo store"
            description="Fictional shop, prices in INR"
            action={
              <Button size="sm" variant="ghost" onClick={newSession}>
                <RotateCcw data-icon="inline-start" /> New session
              </Button>
            }
          >
            <div className="space-y-2">
              {CATALOG.map((p) => {
                const line = cart.find((l) => l.item_id === p.item_id);
                return (
                  <div key={p.item_id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.item_name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {p.item_id} · ₹{p.price.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <QtyButton
                        label="−"
                        onClick={() =>
                          setCart((c) =>
                            c.flatMap((l) => (l.item_id !== p.item_id ? [l] : l.quantity > 1 ? [{ ...l, quantity: l.quantity - 1 }] : [])),
                          )
                        }
                        disabled={!line}
                      />
                      <span className="w-5 text-center font-mono text-sm tabular">{line?.quantity ?? 0}</span>
                      <QtyButton
                        label="+"
                        onClick={() =>
                          setCart((c) =>
                            line ? c.map((l) => (l.item_id === p.item_id ? { ...l, quantity: l.quantity + 1 } : l)) : [...c, { item_id: p.item_id, quantity: 1 }],
                          )
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 mb-1.5 text-xs text-muted-foreground">Arrived from</p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted/70 p-0.5 text-xs">
              {ARRIVALS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setArrival(a.id)}
                  className={cn("rounded-md py-1.5", arrival === a.id ? "bg-card shadow-sm" : "text-muted-foreground")}
                >
                  {a.label}
                </button>
              ))}
            </div>

            <p className="mt-4 mb-1.5 text-xs text-muted-foreground">Checkout journey</p>
            <ol className="grid grid-cols-2 gap-1.5">
              {ECOM_FLOW.map((step, i) => {
                const m = STEP_META[step];
                return (
                  <li key={step}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start font-normal"
                      disabled={!cart.length || running}
                      onClick={() => send(step)}
                    >
                      <span className="font-mono text-[10px] text-muted-foreground">{i + 1}</span>
                      <m.icon className="size-3.5" /> {m.label}
                    </Button>
                  </li>
                );
              })}
            </ol>
            <Button className="mt-3 w-full" onClick={runJourney} disabled={!cart.length || running}>
              <Play data-icon="inline-start" /> {running ? "Sending…" : "Run the full journey"}
            </Button>
            <p className="mt-2 font-mono text-[10px] text-muted-foreground">
              session {session.slice(-6)} · visitor {visitor.slice(-6)}
            </p>
          </Panel>

          <Panel title="Inject tracking bugs" description="Switch one on, run the journey, and watch QA catch it">
            <ul className="space-y-3">
              {FAULTS.map((f) => (
                <li key={f.id} className="flex items-start gap-3">
                  <Switch
                    id={`fault-${f.id}`}
                    checked={faults.has(f.id)}
                    onCheckedChange={(on) =>
                      setFaults((s) => {
                        const n = new Set(s);
                        if (on) n.add(f.id);
                        else n.delete(f.id);
                        return n;
                      })
                    }
                  />
                  <label htmlFor={`fault-${f.id}`} className="cursor-pointer">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <Bug className="size-3.5 text-signal" /> {f.label}
                    </span>
                    <span className="block text-xs text-muted-foreground">{f.detail}</span>
                  </label>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        {/* ---------------- Inspector / QA / docs ---------------- */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-muted/70 p-0.5 text-xs">
              <button onClick={() => setSource("lab")} className={cn("rounded-md px-3 py-1.5", source === "lab" ? "bg-card shadow-sm" : "text-muted-foreground")}>
                Demo store · this browser
              </button>
              <button
                onClick={() => setSource("site")}
                disabled={!liveSite}
                title={liveSite ? undefined : "Connect a site from the data picker to inspect its events"}
                className={cn("rounded-md px-3 py-1.5 disabled:opacity-50", source === "site" ? "bg-card shadow-sm" : "text-muted-foreground")}
              >
                {liveSite ? `Your site · ${liveSite}` : "Your site (not connected)"}
              </button>
            </div>
            <Button size="sm" variant="ghost" onClick={() => { setCutoff(Date.now()); setResolved({}); setSelected(null); }}>
              <RefreshCw data-icon="inline-start" /> Start fresh
            </Button>
          </div>

          <AuditSummary passed={passed} tested={tested.length} total={results.length} events={shown.length} />

          <Tabs defaultValue="inspector">
            <TabsList>
              <TabsTrigger value="inspector">Event inspector</TabsTrigger>
              <TabsTrigger value="validation">Validation</TabsTrigger>
              <TabsTrigger value="datalayer">dataLayer</TabsTrigger>
              <TabsTrigger value="gtm">GTM setup</TabsTrigger>
              <TabsTrigger value="plan">Tracking plan</TabsTrigger>
            </TabsList>

            <TabsContent value="inspector" className="mt-3">
              <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_380px]">
                <Panel bodyClassName="p-0">
                  <EventTable events={shown} statusOf={statusOf} selected={selected} onSelect={setSelected} />
                </Panel>
                <Panel title={sel ? sel.name : "Payload"} description={sel ? `Event ${sel.id.slice(0, 8)}` : "Click an event to see exactly what was stored"}>
                  {sel ? (
                    <div className="space-y-3">
                      <IssueList issues={issues.filter((i) => i.eventId === sel.id)} />
                      <Json value={sel} />
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No event selected.</p>
                  )}
                </Panel>
              </div>
            </TabsContent>

            <TabsContent value="validation" className="mt-3">
              <Panel bodyClassName="p-0">
                <ul className="divide-y">
                  {effective.map((r) => (
                    <li key={r.rule.id} className="flex flex-col gap-2 px-5 py-4 md:flex-row md:items-start">
                      <RuleIcon state={r.state} />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          {r.rule.label}
                          <span className="rounded border px-1.5 py-px font-mono text-[10px] text-muted-foreground uppercase">{r.rule.severity}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{r.rule.description}</p>
                        <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                          {r.checked} checked · {r.failed} failed
                          {r.res && ` · resolved ${new Date(r.res.at).toLocaleTimeString()}`}
                          {r.res?.state === "verified" && ` · retest: ${r.res.checked} new, 0 failed`}
                          {r.res?.state === "regressed" && ` · retest: ${r.res.failed} of ${r.res.checked} new failed`}
                        </p>
                        {r.issues.length > 0 && r.state !== "pass" && (
                          <p className="mt-1.5 text-xs text-signal">
                            {r.issues[r.issues.length - 1].message}
                            {r.issues.length > 1 && ` (+${r.issues.length - 1} more)`}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        {r.state === "fail" && !r.res && (
                          <Button size="sm" variant="outline" onClick={() => resolve(r.rule.id)}>
                            Mark resolved
                          </Button>
                        )}
                        {r.res && r.res.state !== "verified" && (
                          <Button size="sm" onClick={() => runRetest(r.rule.id)}>
                            Retest
                          </Button>
                        )}
                        {r.res && (
                          <Button size="sm" variant="ghost" onClick={() => reopen(r.rule.id)}>
                            Reopen
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
              <p className="mt-2 text-xs text-muted-foreground">
                Resolve → retest only counts events received after you mark a rule resolved, so an old failure can&apos;t hide a fix and an old pass can&apos;t hide a regression.
              </p>
            </TabsContent>

            <TabsContent value="datalayer" className="mt-3">
              <Panel title="window.dataLayer" description="Each step clears the previous ecommerce object, then pushes the event, as Google recommends">
                {dl.length ? (
                  <ul className="space-y-2">
                    {dl.map((d, i) => (
                      <li key={i} className={cn(!d.sent && "opacity-50")}>
                        <p className="mb-1 font-mono text-[10px] text-muted-foreground">
                          {new Date(d.at).toLocaleTimeString()} {d.sent ? "· dataLayer.push(" : "· NOT PUSHED (tag didn't fire) ("}…)
                        </p>
                        <Json value={d.push} compact />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">Use the demo store to push events.</p>
                )}
              </Panel>
            </TabsContent>

            <TabsContent value="gtm" className="mt-3">
              <GtmGuide />
            </TabsContent>

            <TabsContent value="plan" className="mt-3">
              <Panel title="Tracking plan" description="GA4 recommended ecommerce events and the parameters QA requires">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-2 font-normal">#</th>
                      <th className="pb-2 font-normal">Event</th>
                      <th className="pb-2 font-normal">Fires when</th>
                      <th className="pb-2 font-normal">Required parameters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ECOM_FLOW.map((e, i) => (
                      <tr key={e} className="border-t align-top">
                        <td className="py-2 font-mono text-xs text-muted-foreground">{i + 1}</td>
                        <td className="py-2 font-mono text-xs">{e}</td>
                        <td className="py-2 text-xs text-muted-foreground">{PLAN_WHEN[e]}</td>
                        <td className="py-2 font-mono text-xs">{REQUIRED_PARAMS[e].join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-muted-foreground">
                  Every item carries item_id, item_name, price and quantity. value is the sum of price × quantity; shipping and tax travel in their own parameters on purchase.
                </p>
              </Panel>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </Page>
  );
}

const PLAN_WHEN: Record<EcomEvent, string> = {
  view_item: "A product page is shown",
  add_to_cart: "Add to cart succeeds",
  begin_checkout: "Checkout button on the cart page",
  add_shipping_info: "Shipping method submitted",
  add_payment_info: "Payment method submitted",
  purchase: "Order confirmation page, once per order",
};

function QtyButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label === "+" ? "Add one" : "Remove one"}
      className="grid size-6 place-items-center rounded-md border font-mono text-sm hover:bg-accent disabled:opacity-40"
    >
      {label}
    </button>
  );
}

function StorageBadge({ storage }: { storage: "memory" | "turso" | null }) {
  if (!storage) return null;
  const ok = storage === "turso";
  return (
    <span
      className={cn(
        "rounded-md border px-2 py-1 font-mono text-[10px] font-semibold tracking-wide",
        ok ? "border-chart-positive/40 text-foreground" : "border-signal/40 text-signal",
      )}
      title={ok ? "Events persist in a Turso (libSQL) database" : "No database configured: events live in this server instance's memory"}
    >
      STORAGE · {ok ? "TURSO CONNECTED" : "MEMORY ONLY"}
    </span>
  );
}

function AuditSummary({ passed, tested, total, events }: { passed: number; tested: number; total: number; events: number }) {
  const allOk = tested > 0 && passed === tested;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-card px-5 py-3">
      <p className="flex items-baseline gap-2">
        <span className={cn("font-mono text-2xl tabular", tested && !allOk && "text-signal")}>
          {passed}/{tested}
        </span>
        <span className="text-sm text-muted-foreground">checks passed</span>
      </p>
      <p className="text-xs text-muted-foreground">
        {total - tested} not tested yet · {events} event{events === 1 ? "" : "s"} inspected
      </p>
    </div>
  );
}

const STATUS_STYLE: Record<EventStatus, string> = {
  pass: "border-chart-positive/40 text-[color-mix(in_oklch,var(--chart-positive),var(--foreground)_25%)]",
  warning: "border-amber-500/40 text-amber-600 dark:text-amber-400",
  fail: "border-signal/40 text-signal",
};

function EventTable({
  events,
  statusOf,
  selected,
  onSelect,
}: {
  events: ApiEvent[];
  statusOf: Map<string, EventStatus>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  if (!events.length) {
    return <p className="px-5 py-10 text-center text-sm text-muted-foreground">Waiting for events. Run the journey on the left.</p>;
  }
  return (
    <div className="max-h-[560px] overflow-auto">
      <table className="w-full min-w-[760px] text-left text-xs">
        <thead className="sticky top-0 bg-card text-muted-foreground">
          <tr className="border-b">
            {["Status", "Event", "Event ID", "Time", "Page", "Session", "Source", "Currency", "Value"].map((h) => (
              <th key={h} className="px-3 py-2 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="font-mono">
          {events.map((e) => {
            const st = statusOf.get(e.id) ?? "pass";
            return (
              <tr
                key={e.id}
                onClick={() => onSelect(e.id)}
                className={cn("cursor-pointer border-b border-dashed hover:bg-accent/40", selected === e.id && "bg-accent/60")}
              >
                <td className="px-3 py-2">
                  <span className={cn("rounded border px-1.5 py-px text-[10px] uppercase", STATUS_STYLE[st])}>{st}</span>
                </td>
                <td className="px-3 py-2 font-sans font-medium">{e.name}</td>
                <td className="px-3 py-2 text-muted-foreground">{e.id.slice(0, 8)}</td>
                <td className="px-3 py-2 text-muted-foreground">{new Date(e.ts).toLocaleTimeString()}</td>
                <td className="max-w-[160px] truncate px-3 py-2">{e.path}</td>
                <td className="px-3 py-2 text-muted-foreground">{e.session.slice(-6)}</td>
                <td className="px-3 py-2">{e.utm?.source ? `${e.utm.source} / ${e.utm.medium ?? "—"}` : e.referrer ? "referral" : "direct"}</td>
                <td className="px-3 py-2">{e.ecommerce?.currency ?? "—"}</td>
                <td className="px-3 py-2 text-right tabular">{e.ecommerce?.value !== undefined ? e.ecommerce.value.toLocaleString("en-IN") : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function IssueList({ issues }: { issues: { rule: RuleId; severity: string; message: string }[] }) {
  if (!issues.length) {
    return (
      <p className="flex items-center gap-2 rounded-md border border-chart-positive/30 bg-chart-positive/5 px-3 py-2 text-xs">
        <Check className="size-3.5" /> Passes every rule in the tracking plan.
      </p>
    );
  }
  return (
    <ul className="space-y-1.5">
      {issues.map((i, k) => (
        <li key={k} className={cn("flex gap-2 rounded-md border px-3 py-2 text-xs", i.severity === "error" ? "border-signal/30 bg-signal/5" : "border-amber-500/30 bg-amber-500/5")}>
          {i.severity === "error" ? <X className="mt-0.5 size-3.5 shrink-0 text-signal" /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />}
          <span>
            <span className="font-mono text-[10px] text-muted-foreground">{i.rule}</span> {i.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

function RuleIcon({ state }: { state: "pass" | "fail" | "not-tested" | "resolved" }) {
  const map = {
    pass: { Icon: Check, cls: "bg-chart-positive/15 text-[color-mix(in_oklch,var(--chart-positive),var(--foreground)_25%)]", label: "Passed" },
    fail: { Icon: X, cls: "bg-signal/15 text-signal", label: "Failed" },
    "not-tested": { Icon: CircleDashed, cls: "bg-muted text-muted-foreground", label: "Not tested" },
    resolved: { Icon: RefreshCw, cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400", label: "Resolved, awaiting retest" },
  }[state];
  return (
    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", map.cls)} title={map.label} aria-label={map.label}>
      <map.Icon className="size-3.5" />
    </span>
  );
}

function Json({ value, compact }: { value: unknown; compact?: boolean }) {
  return (
    <pre className={cn("overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed", compact ? "max-h-56" : "max-h-[420px]")}>
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

const PUSH_EXAMPLE = `window.dataLayer = window.dataLayer || [];
window.dataLayer.push({ ecommerce: null }); // clear the previous object
window.dataLayer.push({
  event: "begin_checkout",
  ecommerce: {
    currency: "INR",
    value: 2499,
    items: [{
      item_id: "LAMP_001",
      item_name: "Modern Table Lamp",
      price: 2499,
      quantity: 1
    }]
  }
});`;

function GtmGuide() {
  const example: Ecommerce = buildEcommerce("purchase", [{ item_id: "LAMP_001", quantity: 1 }], { transactionId: "T_10234" });
  return (
    <div className="space-y-4">
      <Panel title="1. Push from the site" description="The store pushes one object per step; GTM reads it, the site never calls GA4 directly">
        <pre className="overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">{PUSH_EXAMPLE}</pre>
        <pre className="mt-3 max-h-64 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">
          {`// purchase, sent once on the order confirmation page\nwindow.dataLayer.push({ ecommerce: null });\nwindow.dataLayer.push(${JSON.stringify({ event: "purchase", ecommerce: example }, null, 2)});`}
        </pre>
      </Panel>
      <GtmTable n="2" title="Variables" description="Variables → User-Defined → New → Data Layer Variable" rows={GTM_VARIABLES} />
      <GtmTable n="3" title="Triggers" description="Triggers → New → Custom Event" rows={GTM_TRIGGERS} />
      <GtmTable n="4" title="Tags" description="Tags → New" rows={GTM_TAGS} />
      <Panel title="5. Check it" description="Before publishing the container">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>Open GTM Preview (Tag Assistant) on the store and run the journey once.</li>
          <li>For each step, confirm the custom event appears and &ldquo;GA4 - ecommerce events&rdquo; fired once.</li>
          <li>In the tag&apos;s Variables view, check currency is &ldquo;INR&rdquo; and items has item_id on every line.</li>
          <li>In GA4 DebugView, confirm the six events and that purchase shows transaction_id and value.</li>
          <li>Run this lab&apos;s Validation tab against the same journey: it should read 8/8.</li>
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">
          The GA4 event tag reuses the dataLayer event name ({"{{Event}}"}), so one tag covers all six events. With &ldquo;Send Ecommerce data&rdquo; on, GTM forwards the
          ecommerce object, including items, without mapping each parameter by hand. The variables above are for checks, conditions and other tags.
        </p>
      </Panel>
    </div>
  );
}

function GtmTable({ n, title, description, rows }: { n: string; title: string; description: string; rows: { name: string; type: string; value: string; note: string }[] }) {
  return (
    <Panel title={`${n}. ${title}`} description={description}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="pb-2 font-normal">Name</th>
              <th className="pb-2 font-normal">Type</th>
              <th className="pb-2 font-normal">Configuration</th>
              <th className="pb-2 font-normal">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t align-top">
                <td className="py-2 pr-3 font-medium">{r.name}</td>
                <td className="py-2 pr-3 text-muted-foreground">{r.type}</td>
                <td className="py-2 pr-3 font-mono">{r.value}</td>
                <td className="py-2 text-muted-foreground">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
