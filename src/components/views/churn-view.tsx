"use client";

import NumberFlow from "@number-flow/react";
import { AlertTriangle, Download, FileSpreadsheet, RotateCcw, Sparkles, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ThinkingOrb } from "thinking-orbs";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ChurnFactor, ChurnPrediction, ChurnScoreResponse, RiskLevel } from "@/lib/churn/features";
import {
  detectMapping,
  FIELD_KEYS,
  FIELDS,
  normalizeRows,
  parseCsv,
  type ChurnCustomer,
  type Field,
  type Mapping,
} from "@/lib/churn/mapping";
import { setChurnDataset, useChurnDataset, type ChurnDataset } from "@/lib/churn/store";
import { fmtCurrency, fmtNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ------------------------------ Constants ------------------------------ */

const SAMPLE = { url: "/sample-churn-customers.csv", name: "ChurnRate sample customers.csv", asOf: "2026-11-17" };
const MESSY = { url: "/sample-churn-messy.csv", name: "Messy CRM export.csv", asOf: "2026-11-17" };

const RISK: Record<RiskLevel, { label: string; color: string; range: string }> = {
  critical: { label: "Critical", color: "var(--chart-negative)", range: "over 80%" },
  high: { label: "High", color: "color-mix(in oklch, var(--chart-negative) 55%, oklch(0.8 0.16 75))", range: "60–80%" },
  medium: { label: "Medium", color: "oklch(0.8 0.15 85)", range: "40–60%" },
  low: { label: "Low", color: "var(--chart-positive)", range: "under 40%" },
};
const LEVELS: RiskLevel[] = ["critical", "high", "medium", "low"];
const AT_RISK = new Set<RiskLevel>(["critical", "high"]);

type Scored = { customer: ChurnCustomer; prediction: ChurnPrediction; expectedLoss: number };
type ScoreState =
  | { status: "idle" }
  | { status: "loading"; key: string }
  | { status: "ready"; key: string; response: ChurnScoreResponse }
  | { status: "error"; key: string; error: string };

const pct = (p: number) => `${(p * 100).toFixed(p >= 0.995 || p < 0.001 ? 0 : 1)}%`;

async function score(body: object): Promise<ChurnScoreResponse> {
  const res = await fetch("/api/churn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? `Scoring failed (${res.status})`);
  return json as ChurnScoreResponse;
}

const CHUNK = 5_000;

/**
 * Scores a whole file in 5k-row requests (Vercel caps a request body at 4.5 MB),
 * then explains the riskiest accounts across all of them in one more call.
 */
async function scoreAll(customers: ReturnType<typeof modelInput>[], explainTop: number): Promise<ChurnScoreResponse> {
  if (customers.length <= CHUNK) return score({ customers, explainTop });
  const parts: ChurnScoreResponse[] = [];
  for (let i = 0; i < customers.length; i += CHUNK) {
    parts.push(await score({ customers: customers.slice(i, i + CHUNK), explainTop: 0 }));
  }
  const predictions = parts.flatMap((p) => p.predictions);
  const top = [...predictions].sort((a, b) => b.probability - a.probability).slice(0, explainTop);
  const byId = new Map(customers.map((c) => [c.id, c]));
  const explained = await score({ customers: top.map((p) => byId.get(p.id)!), explainTop });
  const factors = new Map(explained.predictions.map((p) => [p.id, p.factors]));
  return {
    model: explained.model,
    explained: explained.explained,
    predictions: predictions.map((p) => (factors.has(p.id) ? { ...p, factors: factors.get(p.id)! } : p)),
  };
}

/** The model's inputs only: names and emails stay in the browser. */
const modelInput = (c: ChurnCustomer) => ({
  id: c.id,
  mrr: c.mrr,
  plan: c.plan,
  healthScore: c.healthScore,
  daysSinceSignup: c.daysSinceSignup,
  daysSinceActive: c.daysSinceActive,
  supportTickets: c.supportTickets,
  featureUsagePct: c.featureUsagePct,
  loginFrequency: c.loginFrequency,
  npsScore: c.npsScore,
});

/* -------------------------------- View -------------------------------- */

export function ChurnView() {
  const dataset = useChurnDataset();
  const fileRef = useRef<HTMLInputElement>(null);

  const normalized = useMemo(
    () => (dataset ? normalizeRows(dataset.rows, dataset.mapping, dataset.asOf ? new Date(dataset.asOf) : new Date()) : null),
    [dataset],
  );
  const key = dataset ? `${dataset.fileName}|${dataset.rows.length}|${JSON.stringify(dataset.mapping)}|${dataset.asOf}` : "";

  const [scored, setScored] = useState<ScoreState>({ status: "idle" });
  const state: ScoreState = !dataset ? { status: "idle" } : scored.status !== "idle" && scored.key === key ? scored : { status: "loading", key };

  useEffect(() => {
    if (!normalized || !key) return;
    let live = true;
    scoreAll(normalized.customers.map(modelInput), 50)
      .then((response) => live && setScored({ status: "ready", key, response }))
      .catch((e: unknown) => live && setScored({ status: "error", key, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
    };
  }, [normalized, key]);

  // Factors fetched later for customers outside the first explained batch.
  const [extraFactors, setExtraFactors] = useState<Record<string, ChurnFactor[]>>({});
  const addFactors = useCallback((id: string, f: ChurnFactor[]) => setExtraFactors((s) => ({ ...s, [id]: f })), []);

  const rows: Scored[] = useMemo(() => {
    if (state.status !== "ready" || !normalized) return [];
    const byId = new Map(state.response.predictions.map((p) => [p.id, p]));
    return normalized.customers.flatMap((customer) => {
      const prediction = byId.get(customer.id);
      return prediction ? [{ customer, prediction, expectedLoss: prediction.probability * customer.mrr }] : [];
    });
  }, [state, normalized]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((r) => r.customer.id === selectedId) ?? null;

  async function loadFile(text: string, fileName: string, opts: { asOf?: string; sample?: boolean } = {}) {
    try {
      const parsed = parseCsv(text);
      const mapping = detectMapping(parsed);
      const next: ChurnDataset = { fileName, rows: parsed, mapping, asOf: opts.asOf ?? null, sample: !!opts.sample };
      const kept = setChurnDataset(next);
      setExtraFactors({});
      setSelectedId(null);
      const found = Object.keys(mapping).length;
      toast.success(`Loaded ${fmtNumber(parsed.length)} customers`, {
        description: `${found} of ${FIELD_KEYS.length} fields recognised.${kept ? "" : " The file is too large to keep after a reload."}`,
      });
    } catch (e) {
      toast.error("Couldn't read that CSV", { description: e instanceof Error ? e.message : String(e) });
    }
  }

  async function loadSample(which: typeof SAMPLE) {
    const text = await fetch(which.url).then((r) => r.text());
    await loadFile(text, which.name, { asOf: which.asOf, sample: true });
  }

  const actions = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) await loadFile(await file.text(), file.name);
        }}
      />
      {dataset && (
        <Button variant="ghost" size="sm" onClick={() => setChurnDataset(null)} aria-label="Clear data">
          <Trash2 data-icon="inline-start" /> Clear
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={() => loadSample(SAMPLE)}>
        <Sparkles data-icon="inline-start" /> Use sample
      </Button>
      <Button size="sm" onClick={() => fileRef.current?.click()}>
        <Upload data-icon="inline-start" /> Upload CSV
      </Button>
    </>
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Retention · ChurnRate model"
        title="Churn prediction"
        description="Upload a customer export and every account gets a churn probability, with the reasons behind it. Rows are scored with ChurnRate's gradient-boosted model, running inside this app."
        actions={actions}
      />

      {!dataset ? (
        <EmptyState onSample={() => loadSample(SAMPLE)} onMessy={() => loadSample(MESSY)} onUpload={() => fileRef.current?.click()} />
      ) : (
        <>
          <MappingPanel dataset={dataset} skipped={normalized?.skipped.length ?? 0} />

          {state.status === "loading" && (
            <Panel>
              <div className="flex items-center gap-3 py-6 text-sm text-muted-foreground">
                <ThinkingOrb state="solving" size={20} aria-label="Scoring" />
                Scoring {fmtNumber(normalized?.customers.length ?? 0)} customers…
              </div>
            </Panel>
          )}

          {state.status === "error" && (
            <Panel>
              <p className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="size-4" /> {state.error}
              </p>
            </Panel>
          )}

          {state.status === "ready" && (
            <Results rows={rows} response={state.response} dataset={dataset} onSelect={setSelectedId} />
          )}
        </>
      )}

      <CustomerSheet
        row={selected}
        factors={selected ? (selected.prediction.factors.length ? selected.prediction.factors : extraFactors[selected.customer.id]) : undefined}
        onFactors={addFactors}
        onClose={() => setSelectedId(null)}
      />
    </Page>
  );
}

/* ----------------------------- Empty state ----------------------------- */

function EmptyState({ onSample, onMessy, onUpload }: { onSample: () => void; onMessy: () => void; onUpload: () => void }) {
  return (
    <Panel bodyClassName="p-0">
      <div className="grid gap-px overflow-hidden rounded-xl bg-border md:grid-cols-3">
        {[
          { icon: Upload, title: "Upload any customer CSV", body: "Columns are matched by name and by their values: “Monthly Revenue”, “Last Seen” or “Account Health” all work. Only the model's inputs leave your browser.", cta: "Upload CSV", onClick: onUpload },
          { icon: Sparkles, title: "Try ChurnRate's sample", body: "60 SaaS customers with plans, MRR, activity, tickets and NPS: every signal the model uses.", cta: "Use sample", onClick: onSample },
          { icon: FileSpreadsheet, title: "Or a messy export", body: "Different headers, “$49”, “88%”, “Gold” plans and a duplicate row, to see the column matching at work.", cta: "Load messy file", onClick: onMessy },
        ].map(({ icon: Icon, title, body, cta, onClick }) => (
          <div key={title} className="flex flex-col gap-3 bg-card p-6">
            <Icon className="size-5 text-muted-foreground" />
            <h3 className="font-medium">{title}</h3>
            <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
            <Button variant="outline" size="sm" className="self-start" onClick={onClick}>
              {cta}
            </Button>
          </div>
        ))}
      </div>
      <p className="border-t px-6 py-3 text-xs text-muted-foreground">
        Useful columns: plan, MRR, signup date, last active, health score, support tickets, feature usage %, logins a month, NPS.
        Missing ones are estimated from the rest, as ChurnRate does. Download the{" "}
        <a className="underline underline-offset-2" href={SAMPLE.url} download>
          sample CSV
        </a>{" "}
        as a template.
      </p>
    </Panel>
  );
}

/* ------------------------------- Mapping ------------------------------- */

function MappingPanel({ dataset, skipped }: { dataset: ChurnDataset; skipped: number }) {
  const [open, setOpen] = useState(false);
  const headers = Object.keys(dataset.rows[0] ?? {});
  const found = FIELD_KEYS.filter((f) => dataset.mapping[f]);

  const update = (field: Field, column: string) => {
    const mapping: Mapping = { ...dataset.mapping };
    // A column feeds one field: take it off any other field first.
    for (const f of FIELD_KEYS) if (mapping[f] === column) delete mapping[f];
    if (column === "__none") delete mapping[field];
    else mapping[field] = column;
    setChurnDataset({ ...dataset, mapping });
  };

  return (
    <Panel
      title={
        <span className="flex flex-wrap items-center gap-2">
          <FileSpreadsheet className="size-4 text-muted-foreground" />
          {dataset.fileName}
          {dataset.sample && <Badge variant="outline">Sample</Badge>}
        </span>
      }
      description={`${fmtNumber(dataset.rows.length)} rows · ${found.length} of ${FIELD_KEYS.length} fields matched${skipped ? ` · ${skipped} skipped (duplicates)` : ""}${dataset.asOf ? ` · days counted to ${dataset.asOf}` : ""}`}
      action={
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Hide columns" : "Review columns"}
        </Button>
      }
      bodyClassName={open ? undefined : "p-0"}
    >
      {open && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FIELD_KEYS.map((field) => (
            <label key={field} className="flex min-w-0 flex-col gap-1.5 text-xs">
              <span className="text-muted-foreground">{FIELDS[field].label}</span>
              <Select value={dataset.mapping[field] ?? "__none"} onValueChange={(v) => update(field, v)}>
                <SelectTrigger size="sm" className="w-full" aria-label={FIELDS[field].label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Not in file</SelectItem>
                  {headers.map((h) => (
                    <SelectItem key={h} value={h}>
                      {h}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          ))}
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------- Results ------------------------------- */

function Stat({ label, value, format, hint, tone }: { label: string; value: number; format: "number" | "currency" | "percent"; hint: string; tone?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <NumberFlow
        value={value}
        locales="en"
        format={
          format === "currency"
            ? { style: "currency", currency: "USD", maximumFractionDigits: 0 }
            : format === "percent"
              ? { style: "percent", maximumFractionDigits: 1 }
              : { maximumFractionDigits: 0 }
        }
        className="mt-2 block font-heading text-[2rem] leading-none tracking-tight tabular"
        style={tone ? { color: tone } : undefined}
      />
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Results({
  rows,
  response,
  dataset,
  onSelect,
}: {
  rows: Scored[];
  response: ChurnScoreResponse;
  dataset: ChurnDataset;
  onSelect: (id: string) => void;
}) {
  const [sort, setSort] = useState<"loss" | "probability">("loss");
  const [filter, setFilter] = useState<"risk" | "all">("risk");
  const [limit, setLimit] = useState(25);

  const counts = Object.fromEntries(LEVELS.map((l) => [l, rows.filter((r) => r.prediction.riskLevel === l).length])) as Record<RiskLevel, number>;
  const atRisk = rows.filter((r) => AT_RISK.has(r.prediction.riskLevel));
  const mrrAtRisk = atRisk.reduce((s, r) => s + r.customer.mrr, 0);
  const totalMrr = rows.reduce((s, r) => s + r.customer.mrr, 0);
  const expectedLoss = rows.reduce((s, r) => s + r.expectedLoss, 0);
  const avg = rows.length ? rows.reduce((s, r) => s + r.prediction.probability, 0) / rows.length : 0;

  const list = useMemo(() => {
    const base = filter === "risk" ? rows.filter((r) => r.prediction.riskLevel !== "low") : rows;
    return [...base].sort((a, b) =>
      sort === "loss"
        ? b.expectedLoss - a.expectedLoss || b.prediction.probability - a.prediction.probability
        : b.prediction.probability - a.prediction.probability,
    );
  }, [rows, sort, filter]);

  const exportCsv = () => {
    const esc = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = ["customer_id", "name", "email", "company", "plan", "mrr", "churn_probability", "risk_level", "expected_mrr_loss"];
    const body = [...rows]
      .sort((a, b) => b.prediction.probability - a.prediction.probability)
      .map((r) =>
        [r.customer.id, r.customer.name, r.customer.email, r.customer.company, r.customer.plan, r.customer.mrr, r.prediction.probability, r.prediction.riskLevel, r.expectedLoss.toFixed(2)]
          .map(esc)
          .join(","),
      );
    const blob = new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" });
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: dataset.fileName.replace(/\.csv$/i, "") + " – churn scores.csv",
    });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const auc = response.model.metrics.auc_roc;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Customers scored" value={rows.length} format="number" hint={`Average churn risk ${pct(avg)}`} />
        <Stat label="At risk" value={atRisk.length} format="number" hint="High or critical: over 60% likely to churn" tone={atRisk.length ? RISK.critical.color : undefined} />
        <Stat label="MRR at risk" value={mrrAtRisk} format="currency" hint={totalMrr ? `${pct(mrrAtRisk / totalMrr)} of ${fmtCurrency(totalMrr, { compact: true })} MRR` : "No MRR column"} />
        <Stat label="Expected MRR loss" value={expectedLoss} format="currency" hint="Each account's MRR × its churn probability" />
      </div>

      <Panel title="Risk distribution" description={`Model ${response.model.version}${auc ? ` · AUC ${auc.toFixed(2)} on held-out data` : ""}`}>
        <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label="Customers by risk level">
          {LEVELS.map((l) =>
            counts[l] ? <div key={l} style={{ width: `${(counts[l] / rows.length) * 100}%`, background: RISK[l].color }} title={`${RISK[l].label}: ${counts[l]}`} /> : null,
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          {LEVELS.map((l) => (
            <span key={l} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: RISK[l].color }} aria-hidden />
              {RISK[l].label} <span className="text-muted-foreground/70">({RISK[l].range})</span>
              <span className="font-mono text-foreground tabular">{counts[l]}</span>
            </span>
          ))}
        </div>
      </Panel>

      <Panel
        title="Accounts to save first"
        description="Click an account to see why it scored that way and try what-if changes."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ToggleGroup type="single" size="sm" variant="outline" value={filter} onValueChange={(v) => v && setFilter(v as typeof filter)}>
              <ToggleGroupItem value="risk">Medium and above</ToggleGroupItem>
              <ToggleGroupItem value="all">All</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup type="single" size="sm" variant="outline" value={sort} onValueChange={(v) => v && setSort(v as typeof sort)}>
              <ToggleGroupItem value="loss">By revenue at stake</ToggleGroupItem>
              <ToggleGroupItem value="probability">By probability</ToggleGroupItem>
            </ToggleGroup>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download data-icon="inline-start" /> Export
            </Button>
          </div>
        }
        bodyClassName="p-0 pt-3"
      >
        {list.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">No account is above low risk. Switch to “All” to see every score.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
                  <th className="px-5 py-2 font-normal">Account</th>
                  <th className="px-3 py-2 font-normal">Plan</th>
                  <th className="px-3 py-2 text-right font-normal">MRR</th>
                  <th className="px-3 py-2 text-right font-normal">Inactive</th>
                  <th className="px-3 py-2 font-normal">Churn risk</th>
                  <th className="px-5 py-2 text-right font-normal">Expected loss</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map(({ customer: c, prediction: p, expectedLoss }) => (
                  <tr
                    key={c.id}
                    tabIndex={0}
                    onClick={() => onSelect(c.id)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(c.id))}
                    className="cursor-pointer border-b last:border-0 hover:bg-muted/40 focus-visible:bg-muted/60 focus-visible:outline-none"
                  >
                    <td className="max-w-[240px] px-5 py-2.5">
                      <div className="truncate font-medium">{c.company ?? c.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{c.company ? c.name : (c.email ?? c.id)}</div>
                    </td>
                    <td className="px-3 py-2.5 capitalize">{c.originalPlan ?? c.plan}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular">{fmtCurrency(c.mrr)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular text-muted-foreground">
                      {c.daysSinceActive == null ? "–" : `${c.daysSinceActive}d`}
                    </td>
                    <td className="px-3 py-2.5">
                      <RiskMeter probability={p.probability} level={p.riskLevel} />
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular">{fmtCurrency(Math.round(expectedLoss))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > limit && (
          <div className="border-t px-5 py-3">
            <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + 50)}>
              Show more ({fmtNumber(list.length - limit)} left)
            </Button>
          </div>
        )}
      </Panel>
    </>
  );
}

function RiskMeter({ probability, level }: { probability: number; level: RiskLevel }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${Math.max(probability * 100, 2)}%`, background: RISK[level].color }} />
      </div>
      <span className="w-12 font-mono text-xs tabular">{pct(probability)}</span>
      <span className="text-xs" style={{ color: RISK[level].color }}>
        {RISK[level].label}
      </span>
    </div>
  );
}

/* --------------------------- Customer detail --------------------------- */

type WhatIfKey = "daysSinceActive" | "healthScore" | "loginFrequency" | "supportTickets" | "featureUsagePct" | "npsScore";
const WHAT_IF: { key: WhatIfKey; label: string; min: number; max: number; step: number; unit?: string }[] = [
  { key: "daysSinceActive", label: "Days since last active", min: 0, max: 365, step: 1, unit: "d" },
  { key: "healthScore", label: "Health score", min: 0, max: 100, step: 1 },
  { key: "loginFrequency", label: "Logins a month", min: 0, max: 60, step: 1 },
  { key: "featureUsagePct", label: "Feature usage", min: 0, max: 100, step: 1, unit: "%" },
  { key: "supportTickets", label: "Support tickets", min: 0, max: 30, step: 1 },
  { key: "npsScore", label: "NPS", min: 0, max: 10, step: 1 },
];

function CustomerSheet({
  row,
  factors,
  onFactors,
  onClose,
}: {
  row: Scored | null;
  factors: ChurnFactor[] | undefined;
  onFactors: (id: string, f: ChurnFactor[]) => void;
  onClose: () => void;
}) {
  const c = row?.customer;
  const [overrides, setOverrides] = useState<{ id: string; values: Partial<Record<WhatIfKey, number>> }>({ id: "", values: {} });
  const values = c && overrides.id === c.id ? overrides.values : {};
  const changed = Object.keys(values).length > 0;
  const [whatIf, setWhatIf] = useState<{ sig: string; prediction: ChurnPrediction } | null>(null);
  const sig = c ? `${c.id}|${JSON.stringify(values)}` : "";

  // Explain customers outside the first batch when they're opened.
  useEffect(() => {
    if (!c || factors) return;
    let live = true;
    score({ customers: [modelInput(c)], explainTop: 1 })
      .then((r) => live && onFactors(c.id, r.predictions[0]?.factors ?? []))
      .catch(() => live && onFactors(c.id, []));
    return () => {
      live = false;
    };
  }, [c, factors, onFactors]);

  // Re-score the what-if version, debounced while a slider moves.
  useEffect(() => {
    if (!c || !changed) return;
    let live = true;
    const t = setTimeout(() => {
      score({ customers: [{ ...modelInput(c), ...values }], explainTop: 1 })
        .then((r) => live && r.predictions[0] && setWhatIf({ sig, prediction: r.predictions[0] }))
        .catch(() => undefined);
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // `values` is captured through `sig`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, changed]);

  const current = whatIf && whatIf.sig === sig && changed ? whatIf.prediction : null;
  const shownFactors = current?.factors ?? factors;
  const base = row?.prediction;

  return (
    <Sheet open={!!row} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {c && base && (
          <>
            <SheetHeader className="border-b">
              <SheetTitle>{c.company ?? c.name}</SheetTitle>
              <SheetDescription>
                {[c.company ? c.name : null, c.email, `${c.originalPlan ?? c.plan} · ${fmtCurrency(c.mrr)}/mo`].filter(Boolean).join(" · ")}
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-6 p-4">
              <div className="flex items-end gap-6">
                <div>
                  <p className="text-xs text-muted-foreground">Churn probability</p>
                  <p className="font-heading text-5xl leading-none tracking-tight tabular" style={{ color: RISK[base.riskLevel].color }}>
                    {pct(base.probability)}
                  </p>
                  <p className="mt-1 text-xs" style={{ color: RISK[base.riskLevel].color }}>
                    {RISK[base.riskLevel].label} risk
                  </p>
                </div>
                {changed && (
                  <div aria-live="polite">
                    <p className="text-xs text-muted-foreground">With your changes</p>
                    {current ? (
                      <p className="font-heading text-5xl leading-none tracking-tight tabular" style={{ color: RISK[current.riskLevel].color }}>
                        {pct(current.probability)}
                      </p>
                    ) : (
                      <ThinkingOrb state="working" size={32} aria-label="Re-scoring" />
                    )}
                    {current && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {current.probability < base.probability ? "−" : "+"}
                        {Math.abs((current.probability - base.probability) * 100).toFixed(1)} points
                      </p>
                    )}
                  </div>
                )}
              </div>

              <section>
                <h3 className="text-sm font-medium">Why this score</h3>
                <p className="mb-3 text-xs text-muted-foreground">
                  Each signal&apos;s share of this account&apos;s score (SHAP values).
                </p>
                {!shownFactors ? (
                  <ThinkingOrb state="weaving" size={20} aria-label="Explaining" />
                ) : (
                  <ul className="space-y-2">
                    {shownFactors.map((f) => (
                      <FactorBar key={f.feature} factor={f} />
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-medium">What if…</h3>
                    <p className="text-xs text-muted-foreground">Move a signal to see how the score responds.</p>
                  </div>
                  {changed && (
                    <Button variant="ghost" size="sm" onClick={() => setOverrides({ id: c.id, values: {} })}>
                      <RotateCcw data-icon="inline-start" /> Reset
                    </Button>
                  )}
                </div>
                <div className="space-y-4">
                  {WHAT_IF.map((w) => {
                    const original = c[w.key];
                    const value = values[w.key] ?? original ?? w.min;
                    return (
                      <label key={w.key} className="block text-xs">
                        <span className="flex justify-between">
                          <span className="text-muted-foreground">{w.label}</span>
                          <span className="font-mono tabular">
                            {original == null && values[w.key] == null ? "estimated" : `${Math.round(value)}${w.unit ?? ""}`}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={w.min}
                          max={w.max}
                          step={w.step}
                          value={Math.min(Math.max(value, w.min), w.max)}
                          onChange={(e) =>
                            setOverrides({ id: c.id, values: { ...values, [w.key]: Number(e.target.value) } })
                          }
                          className="mt-1.5 w-full accent-foreground"
                        />
                      </label>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function FactorBar({ factor }: { factor: ChurnFactor }) {
  const up = factor.direction === "increases_risk";
  const width = Math.min(Math.abs(factor.impact) * 100, 100);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_3.5rem] items-center gap-3 text-xs">
      <span className="truncate">{factor.label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className={cn("block h-full rounded-full")}
          style={{ width: `${Math.max(width, 3)}%`, background: up ? "var(--chart-negative)" : "var(--chart-positive)" }}
        />
      </span>
      <span className={cn("text-right font-mono tabular", up ? "text-[var(--chart-negative)]" : "text-[var(--chart-positive)]")}>
        {up ? "↑" : "↓"} {Math.round(Math.abs(factor.impact) * 100)}%
      </span>
    </li>
  );
}
