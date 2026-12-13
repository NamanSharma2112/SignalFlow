import { buildFeatures, type ChurnCustomerInput, type ChurnScoreResponse } from "@/lib/churn/features";
import { MODEL_INFO, predict } from "@/lib/churn/model";

/** Rows per request. Scoring 20k rows takes ~0.3 s; explanations are capped separately. */
const MAX_ROWS = 20_000;
/** Customers explained per request: the riskiest ones, plus any asked for by id. */
const MAX_EXPLAINED = 150;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function clean(row: unknown, index: number): ChurnCustomerInput {
  const r = (row ?? {}) as Record<string, unknown>;
  return {
    id: typeof r.id === "string" && r.id ? r.id.slice(0, 200) : `row-${index + 1}`,
    mrr: Math.max(num(r.mrr) ?? 0, 0),
    plan: typeof r.plan === "string" ? r.plan.slice(0, 40) : "free",
    healthScore: num(r.healthScore),
    daysSinceSignup: num(r.daysSinceSignup),
    daysSinceActive: num(r.daysSinceActive),
    supportTickets: num(r.supportTickets),
    featureUsagePct: num(r.featureUsagePct),
    loginFrequency: num(r.loginFrequency),
    npsScore: num(r.npsScore),
  };
}

/** Model version and quality metrics. */
export function GET() {
  return Response.json(MODEL_INFO);
}

/**
 * Scores customers with ChurnRate's churn model.
 * Body: `{ customers: ChurnCustomerInput[], explain?: string[], explainTop?: number }`.
 * Every row gets a probability; the `explainTop` riskiest rows and any ids in
 * `explain` also get the factors behind their score.
 */
export async function POST(request: Request) {
  let body: { customers?: unknown; explain?: unknown; explainTop?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.customers)) {
    return Response.json({ error: "`customers` must be an array" }, { status: 400 });
  }
  if (body.customers.length > MAX_ROWS) {
    return Response.json({ error: `At most ${MAX_ROWS.toLocaleString("en")} customers per request` }, { status: 413 });
  }

  const customers = body.customers.map(clean);
  const features = customers.map(buildFeatures);
  const scored = customers.map((c, i) => predict(c.id, features[i], false));

  const asked = new Set(Array.isArray(body.explain) ? body.explain.filter((id): id is string => typeof id === "string") : []);
  const top = Math.min(Math.max(num(body.explainTop) ?? 50, 0), MAX_EXPLAINED);
  const order = scored.map((_, i) => i).sort((a, b) => scored[b].probability - scored[a].probability);
  const toExplain = new Set([...order.slice(0, top), ...order.filter((i) => asked.has(customers[i].id))].slice(0, MAX_EXPLAINED));

  const predictions = scored.map((p, i) => (toExplain.has(i) ? predict(p.id, features[i]) : p));

  return Response.json({
    model: MODEL_INFO,
    explained: [...toExplain].map((i) => customers[i].id),
    predictions,
  } satisfies ChurnScoreResponse);
}
