"use client";

import { FlaskConical, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDataset } from "@/hooks/use-dataset";
import type { Experiment } from "@/lib/experiments";
import { fmtDelta, fmtNumber, fmtPercent } from "@/lib/format";
import { analyse, sampleSizePerVariant, type Verdict } from "@/lib/stats";
import { setWorkspace } from "@/lib/store";
import { cn } from "@/lib/utils";

const VERDICT: Record<Verdict, { label: string; className: string }> = {
  winner: { label: "Significant win", className: "bg-chart-positive/15 text-[color-mix(in_oklch,var(--chart-positive),var(--foreground)_30%)]" },
  loser: { label: "Significant loss", className: "bg-chart-negative/12 text-[color-mix(in_oklch,var(--chart-negative),var(--foreground)_20%)]" },
  inconclusive: { label: "Inconclusive", className: "bg-chart-5/20 text-[color-mix(in_oklch,var(--chart-5),var(--foreground)_55%)]" },
  "needs-data": { label: "Needs more data", className: "bg-muted text-muted-foreground" },
};

export function ExperimentsView() {
  const { t, experiments } = useDataset();
  const params = useSearchParams();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creatingState, setCreating] = useState(false);
  // Opened from an insight or the command menu with ?new=1&name=…
  const creating = creatingState || params.get("new") === "1";
  const selected = experiments.find((e) => e.id === selectedId) ?? experiments[0];

  const closeCreate = (open: boolean) => {
    setCreating(open);
    if (!open && params.get("new")) router.replace("/experiments");
  };

  const counts = useMemo(() => {
    const c = { Running: 0, Completed: 0, Draft: 0 };
    for (const e of experiments) c[e.status]++;
    return c;
  }, [experiments]);

  return (
    <Page>
      <PageHeader
        eyebrow={`Experiment studio · ${counts.Running} running · ${counts.Completed} completed`}
        title="Hypothesis in, learning out."
        description="Write down what you believe, test it on real traffic and let the numbers decide. SignalFlow separates statistically meaningful results from small or noisy samples."
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus data-icon="inline-start" /> New experiment
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div role="listbox" aria-label="Experiments" className="space-y-2">
          {experiments.map((e) => {
            const a = analyse(e.a, e.b);
            const active = selected?.id === e.id;
            return (
              <button
                key={e.id}
                role="option"
                aria-selected={active}
                onClick={() => setSelectedId(e.id)}
                className={cn(
                  "relative w-full rounded-xl border bg-card p-4 text-left transition-colors duration-150",
                  active ? "border-foreground/30" : "hover:border-foreground/15",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="experiment-active"
                    className="absolute top-4 bottom-4 left-0 w-0.5 bg-signal"
                    style={{ borderRadius: 2 }}
                    transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                    {e.surface} · {e.status}
                  </span>
                  {e.status !== "Draft" && (
                    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", VERDICT[a.verdict].className)}>
                      {VERDICT[a.verdict].label}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-snug font-medium">{e.name}</p>
                {e.status !== "Draft" && (
                  <p className="mt-1 font-mono text-xs text-muted-foreground tabular">
                    {fmtDelta(a.lift)} · {fmtNumber(e.a.visitors + e.b.visitors, { compact: true })} visitors
                  </p>
                )}
              </button>
            );
          })}
          <SampleSizeCalculator />
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          {selected && (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.12 } }}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            >
              <ExperimentDetail e={selected} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <CreateExperimentDialog
        open={creating}
        onOpenChange={closeCreate}
        templateId={t.id}
        initial={{
          name: params.get("name") ?? "",
          hypothesis: params.get("hypothesis") ?? "",
          metric: params.get("metric") ?? "",
        }}
        onCreated={(id) => setSelectedId(id)}
      />
    </Page>
  );
}

function ExperimentDetail({ e }: { e: Experiment }) {
  const a = analyse(e.a, e.b);
  const editable = !e.sample;
  const maxRate = Math.max(a.rateA, a.rateB, 1e-9);

  const update = (patch: Partial<Experiment>) =>
    setWorkspace((s) => ({ experiments: s.experiments.map((x) => (x.id === e.id ? { ...x, ...patch } : x)) }));

  // CI plot domain: symmetric around zero.
  const span = Math.max(Math.abs(a.ci[0]), Math.abs(a.ci[1]), 0.005) * 1.25;
  const pos = (v: number) => `${((v + span) / (2 * span)) * 100}%`;

  return (
    <Panel bodyClassName="p-6 md:p-8">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{e.surface}</Badge>
        <Badge variant="outline">Metric: {e.metric}</Badge>
        {e.sample ? <Badge variant="secondary">Sample</Badge> : <Badge variant="secondary">Yours</Badge>}
        <span className="ml-auto text-xs text-muted-foreground">Started {e.startedAt}</span>
      </div>
      <h2 className="mt-5 font-heading text-4xl leading-[1.05] tracking-tight text-balance">{e.name}</h2>
      <blockquote className="mt-4 border-l-2 border-signal pl-4 text-[15px] leading-relaxed text-muted-foreground text-pretty">
        <span className="font-mono text-[10px] tracking-wider text-foreground uppercase">Hypothesis</span>
        <br />
        {e.hypothesis}
      </blockquote>

      {e.status === "Draft" && !editable ? (
        <p className="mt-8 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          Not started yet. Launch it to start collecting visitors for each variant.
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {([e.a, e.b] as const).map((v, i) => {
              const rate = i === 0 ? a.rateA : a.rateB;
              return (
                <div key={i} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{i === 0 ? "A · Control" : "B · Variant"}</span>
                    {i === 1 && <span className={cn("font-mono text-xs", a.lift >= 0 ? "text-chart-positive" : "text-chart-negative")}>{fmtDelta(a.lift)}</span>}
                  </div>
                  <p className="mt-1 truncate font-medium">{v.name}</p>
                  <p className="mt-3 font-heading text-4xl leading-none tabular">{fmtPercent(rate, 2)}</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out-expo)]"
                      style={{ transform: `scaleX(${rate / maxRate})`, background: i === 0 ? "var(--chart-6)" : "var(--chart-1)" }}
                    />
                  </div>
                  {editable ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <NumField label="Visitors" value={v.visitors} onChange={(n) => update(i === 0 ? { a: { ...e.a, visitors: n } } : { b: { ...e.b, visitors: n } })} />
                      <NumField label="Conversions" value={v.conversions} onChange={(n) => update(i === 0 ? { a: { ...e.a, conversions: n } } : { b: { ...e.b, conversions: n } })} />
                    </div>
                  ) : (
                    <p className="mt-2 font-mono text-xs text-muted-foreground tabular">
                      {fmtNumber(v.conversions)} / {fmtNumber(v.visitors)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl border p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className={cn("rounded-md px-2 py-1 text-xs font-medium", VERDICT[a.verdict].className)}>{VERDICT[a.verdict].label}</span>
              <p className="text-sm text-pretty">{a.summary}</p>
            </div>
            <div className="mt-6">
              <p className="mb-2 text-xs text-muted-foreground">95% confidence interval of the difference (B − A), percentage points</p>
              <div className="relative h-10">
                <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
                <div className="absolute top-1 bottom-1 w-px bg-foreground/40" style={{ left: "50%" }} />
                <span className="absolute -bottom-3 -translate-x-1/2 font-mono text-[10px] text-muted-foreground" style={{ left: "50%" }}>0</span>
                <div
                  className={cn("absolute top-1/2 h-2 -translate-y-1/2 rounded-full", a.ci[0] > 0 ? "bg-chart-positive/60" : a.ci[1] < 0 ? "bg-chart-negative/60" : "bg-chart-5/70")}
                  style={{ left: pos(a.ci[0]), width: `calc(${pos(a.ci[1])} - ${pos(a.ci[0])})` }}
                />
                <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground" style={{ left: pos(a.rateB - a.rateA) }} />
              </div>
              <p className="mt-5 font-mono text-[11px] text-muted-foreground tabular">
                Difference {pts(a.rateB - a.rateA)} · 95% CI {pts(a.ci[0])} to {pts(a.ci[1])} · p{" "}
                {a.pValue < 0.001 ? "< 0.001" : `= ${a.pValue.toFixed(3)}`}
              </p>
            </div>
            <div className="mt-5">
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>Sample progress</span>
                <span className="font-mono tabular">
                  {fmtNumber(Math.min(e.a.visitors, e.b.visitors))} / {Number.isFinite(a.requiredPerVariant) ? fmtNumber(a.requiredPerVariant) : "—"} per variant
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full origin-left rounded-full bg-foreground/70 transition-transform duration-500 ease-[var(--ease-out-expo)]" style={{ transform: `scaleX(${a.progress})` }} />
              </div>
            </div>
          </div>
        </>
      )}

      <div className="mt-6">
        <Label htmlFor={`learn-${e.id}`} className="text-xs text-muted-foreground">
          What we learned
        </Label>
        {editable ? (
          <Textarea
            id={`learn-${e.id}`}
            className="mt-2 min-h-20"
            placeholder="Record the result and what you'll do next, even if it was inconclusive."
            value={e.learnings ?? ""}
            onChange={(ev) => update({ learnings: ev.target.value })}
          />
        ) : (
          <p className="mt-2 text-sm leading-relaxed">{e.learnings ?? "Still running. Document learnings when it ends."}</p>
        )}
      </div>

      {editable && (
        <div className="mt-6 flex flex-wrap gap-2">
          <Select value={e.status} onValueChange={(v) => update({ status: v as Experiment["status"] })}>
            <SelectTrigger size="sm" className="w-36" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Draft">Draft</SelectItem>
              <SelectItem value="Running">Running</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              setWorkspace((s) => ({ experiments: s.experiments.filter((x) => x.id !== e.id) }));
              toast("Experiment deleted");
            }}
          >
            <Trash2 data-icon="inline-start" /> Delete
          </Button>
        </div>
      )}
    </Panel>
  );
}

function pts(v: number) {
  return `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(2)} pts`;
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="grid gap-1 text-[11px] text-muted-foreground">
      {label}
      <Input type="number" min={0} inputMode="numeric" value={value} onChange={(e) => onChange(Math.max(0, Math.floor(Number(e.target.value) || 0)))} className="h-7 font-mono text-xs" />
    </label>
  );
}

function SampleSizeCalculator() {
  const [base, setBase] = useState(3);
  const [mde, setMde] = useState(10);
  const n = sampleSizePerVariant(base / 100, mde / 100);
  return (
    <div className="rounded-xl border border-dashed p-4">
      <p className="text-sm font-medium">Before you start: sample size</p>
      <p className="mt-0.5 text-xs text-muted-foreground">95% confidence, 80% power</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-[11px] text-muted-foreground">
          Baseline rate %
          <Input type="number" min={0.1} step={0.1} value={base} onChange={(e) => setBase(Number(e.target.value))} className="h-7 font-mono text-xs" />
        </label>
        <label className="grid gap-1 text-[11px] text-muted-foreground">
          Detect lift %
          <Input type="number" min={1} step={1} value={mde} onChange={(e) => setMde(Number(e.target.value))} className="h-7 font-mono text-xs" />
        </label>
      </div>
      <p className="mt-3 text-sm">
        <span className="font-heading text-2xl tabular">{Number.isFinite(n) ? fmtNumber(n) : "—"}</span>{" "}
        <span className="text-muted-foreground">visitors per variant</span>
      </p>
    </div>
  );
}

function CreateExperimentDialog({
  open,
  onOpenChange,
  templateId,
  initial,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  templateId: string;
  initial: { name: string; hypothesis: string; metric: string };
  onCreated: (id: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {/* Content unmounts when closed, so the form re-reads its prefill on every open. */}
        <CreateExperimentForm templateId={templateId} initial={initial} onCreated={onCreated} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CreateExperimentForm({
  templateId,
  initial,
  onCreated,
  onClose,
}: {
  templateId: string;
  initial: { name: string; hypothesis: string; metric: string };
  onCreated: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [hypothesis, setHypothesis] = useState(initial.hypothesis);
  const [metric, setMetric] = useState(initial.metric);
  const [surface, setSurface] = useState<Experiment["surface"]>("Landing page");
  const [a, setA] = useState("Control");
  const [b, setB] = useState("Variant");

  const valid = name.trim() && hypothesis.trim().length > 15 && metric.trim();

  function create() {
    if (!valid) return;
    const id = `${templateId}-u-${Date.now().toString(36)}`;
    const exp: Experiment = {
      id,
      name: name.trim(),
      hypothesis: hypothesis.trim(),
      metric: metric.trim(),
      surface,
      status: "Running",
      startedAt: new Date().toLocaleDateString("en", { month: "short", day: "numeric" }),
      a: { name: a || "Control", visitors: 0, conversions: 0 },
      b: { name: b || "Variant", visitors: 0, conversions: 0 },
    };
    setWorkspace((s) => ({ experiments: [exp, ...s.experiments] }));
    onCreated(id);
    onClose();
    toast.success("Experiment created", { description: "Enter visitors and conversions as results come in." });
    window.signalflow?.track("experiment_created", { surface });
  }

  return (
    <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-2xl font-normal">
            <FlaskConical className="size-5 text-signal" /> New experiment
          </DialogTitle>
          <DialogDescription>A good hypothesis says what you&apos;ll change, what will happen, and why.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="exp-name">Name</Label>
            <Input id="exp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Start Free Trial vs Get Started" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="exp-hyp">Hypothesis</Label>
            <Textarea
              id="exp-hyp"
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              placeholder="Changing “Get Started” to “Start Free Trial” will increase signup conversions because…"
              className="min-h-24"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="exp-metric">Primary metric</Label>
              <Input id="exp-metric" value={metric} onChange={(e) => setMetric(e.target.value)} placeholder="Signup rate" />
            </div>
            <div className="grid gap-1.5">
              <Label>Surface</Label>
              <Select value={surface} onValueChange={(v) => setSurface(v as Experiment["surface"])}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["Landing page", "CTA", "Campaign creative", "Email", "Checkout", "Content"] as const).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="exp-a">Variant A (control)</Label>
              <Input id="exp-a" value={a} onChange={(e) => setA(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="exp-b">Variant B</Label>
              <Input id="exp-b" value={b} onChange={(e) => setB(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={create} disabled={!valid}>
            Create experiment
          </Button>
        </DialogFooter>
    </>
  );
}
