/**
 * Churn model inputs, shared by the server scorer and the churn page.
 *
 * Mirrors ChurnRate's ML service (`ml-service/app/services/feature_engineering.py`)
 * and its backend's `buildFeatures`, so a customer scores the same here as there.
 */

export type Plan = "free" | "starter" | "pro" | "enterprise";

/** The nine raw signals the model takes, as ChurnRate's `/api/predict` does. */
export interface ModelFeatures {
  mrr: number;
  health_score: number;
  plan: string;
  days_since_signup: number;
  days_since_active: number;
  support_tickets: number;
  feature_usage_pct: number;
  login_frequency: number;
  nps_score: number;
}

export const DEFAULT_FEATURES: ModelFeatures = {
  mrr: 0,
  health_score: 50,
  plan: "free",
  days_since_signup: 0,
  days_since_active: 0,
  support_tickets: 0,
  feature_usage_pct: 50,
  login_frequency: 5,
  nps_score: 7,
};

export const PLAN_ENCODING: Record<Plan, number> = { free: 0, starter: 1, pro: 2, enterprise: 3 };

export type RiskLevel = "critical" | "high" | "medium" | "low";

export function riskLevelFor(probability: number): RiskLevel {
  if (probability > 0.8) return "critical";
  if (probability > 0.6) return "high";
  if (probability > 0.4) return "medium";
  return "low";
}

export interface ChurnFactor {
  feature: string;
  label: string;
  /** Share of this customer's total explanation, signed. */
  impact: number;
  direction: "increases_risk" | "reduces_risk";
}

export interface ChurnPrediction {
  id: string;
  probability: number;
  riskLevel: RiskLevel;
  factors: ChurnFactor[];
}

export interface ChurnScoreResponse {
  model: { version: string; metrics: Record<string, number> };
  /** Ids that came back with factors; the rest can be explained on request. */
  explained: string[];
  predictions: ChurnPrediction[];
}

/** One row as the page sends it: whatever the CSV gave us, nulls for gaps. */
export interface ChurnCustomerInput {
  id: string;
  mrr: number;
  plan: string;
  healthScore: number | null;
  daysSinceSignup: number | null;
  daysSinceActive: number | null;
  supportTickets: number | null;
  featureUsagePct: number | null;
  loginFrequency: number | null;
  npsScore: number | null;
}

/** ChurnRate's `deriveHealthScore`: a health score from the signals a file does have. */
export function deriveHealthScore(c: ChurnCustomerInput, daysSinceActive: number): number {
  const parts: { value: number; weight: number }[] = [
    { value: Math.max(0, 100 - daysSinceActive * 2.2), weight: 3 },
  ];
  if (c.featureUsagePct != null) parts.push({ value: c.featureUsagePct, weight: 2 });
  if (c.loginFrequency != null) parts.push({ value: Math.min(c.loginFrequency / 20, 1) * 100, weight: 1.5 });
  if (c.npsScore != null) parts.push({ value: c.npsScore * 10, weight: 1.5 });
  if (c.supportTickets != null) parts.push({ value: Math.max(0, 100 - c.supportTickets * 12), weight: 1 });
  const total = parts.reduce((s, p) => s + p.weight, 0);
  const weighted = parts.reduce((s, p) => s + p.value * p.weight, 0) / total;
  return Math.round(Math.min(Math.max(weighted, 0), 100));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * ChurnRate's `buildFeatures`: fills any signal the file lacks from the ones it
 * has, so the model never sees half its inputs pinned to the same default.
 */
export function buildFeatures(c: ChurnCustomerInput): ModelFeatures {
  const daysSinceActive = Math.max(0, Math.floor(c.daysSinceActive ?? 0));
  const daysSinceSignup = Math.max(0, Math.floor(c.daysSinceSignup ?? 0));
  const health =
    c.healthScore != null && c.healthScore > 0 && c.healthScore !== 50
      ? c.healthScore
      : deriveHealthScore(c, daysSinceActive);

  const featureUsage = c.featureUsagePct ?? Math.min(Math.max(health * 0.8, 5), 100);
  const loginFrequency = c.loginFrequency ?? Math.max(0, 20 - daysSinceActive * 0.6);
  const nps = c.npsScore ?? Math.min(Math.max(health / 10, 0), 10);
  const tickets = c.supportTickets ?? (health < 40 ? 4 : health < 70 ? 2 : 1);

  return {
    mrr: c.mrr,
    health_score: health,
    plan: c.plan,
    days_since_signup: daysSinceSignup,
    days_since_active: daysSinceActive,
    support_tickets: Math.round(tickets),
    feature_usage_pct: round2(featureUsage),
    login_frequency: round2(loginFrequency),
    nps_score: round2(nps),
  };
}

function engagementScore(f: ModelFeatures): number {
  return (
    f.health_score * 0.3 +
    f.feature_usage_pct * 0.25 +
    f.login_frequency * 2.0 +
    f.nps_score * 3.0 -
    f.days_since_active * 1.5
  );
}

/** `extract_features`: the 11-column vector, in the order the trees index it. */
export function featureVector(f: ModelFeatures): number[] {
  const plan = PLAN_ENCODING[String(f.plan).toLowerCase() as Plan] ?? 0;
  const activityRatio = f.days_since_active / Math.max(f.days_since_signup, 1);
  return [
    f.mrr,
    f.health_score,
    plan,
    f.days_since_signup,
    f.days_since_active,
    f.support_tickets,
    f.feature_usage_pct,
    f.login_frequency,
    f.nps_score,
    activityRatio,
    engagementScore(f),
  ];
}
