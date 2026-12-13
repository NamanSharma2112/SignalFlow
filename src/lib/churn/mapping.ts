/**
 * Maps any customer export onto the churn model's inputs.
 *
 * Ported from ChurnRate's `backend/src/services/schema-mapping.ts`: every column
 * is scored against a synonym list plus a check on its values, so "Account
 * Name", "Monthly Revenue" or "Last Seen" are recognised without a fixed header.
 */
import type { ChurnCustomerInput } from "./features";

export type Field =
  | "email"
  | "name"
  | "company"
  | "plan"
  | "mrr"
  | "signupDate"
  | "lastActiveAt"
  | "healthScore"
  | "supportTickets"
  | "featureUsagePct"
  | "loginFrequency"
  | "npsScore"
  | "externalId";

type FieldType = "string" | "number" | "date" | "percent" | "currency";

interface FieldSpec {
  type: FieldType;
  label: string;
  /** Lower-cased, punctuation-stripped aliases, best first. */
  aliases: string[];
  hints?: string[];
}

export const FIELDS: Record<Field, FieldSpec> = {
  email: {
    type: "string",
    label: "Email",
    aliases: ["email", "emailaddress", "useremail", "contactemail", "primaryemail", "workemail", "billingemail", "mail"],
    hints: ["email", "mail"],
  },
  name: {
    type: "string",
    label: "Contact name",
    aliases: ["name", "fullname", "customername", "contactname", "contact", "username", "displayname", "primarycontact", "owner"],
    hints: ["name", "contact"],
  },
  company: {
    type: "string",
    label: "Company",
    aliases: ["company", "companyname", "account", "accountname", "organisation", "organization", "org", "business", "customer", "client", "workspace", "team", "tenant"],
    hints: ["company", "account", "organ", "client", "business"],
  },
  plan: {
    type: "string",
    label: "Plan",
    aliases: ["plan", "planname", "tier", "subscription", "subscriptionplan", "subscriptiontier", "package", "productname", "product", "pricingplan", "licensetype"],
    hints: ["plan", "tier", "subscription", "package"],
  },
  mrr: {
    type: "currency",
    label: "MRR",
    aliases: ["mrr", "monthlyrecurringrevenue", "monthlyrevenue", "revenue", "monthlyspend", "monthlyvalue", "amount", "subscriptionamount", "price", "monthlyprice", "arr", "annualrecurringrevenue", "spend"],
    hints: ["mrr", "revenue", "spend", "amount", "price", "arr"],
  },
  signupDate: {
    type: "date",
    label: "Signup date",
    aliases: ["signupdate", "signedup", "signup", "createdat", "created", "createddate", "startdate", "subscriptionstart", "joindate", "joined", "customersince", "firstseen", "registrationdate", "onboardingdate"],
    hints: ["signup", "created", "start", "join", "since", "registration"],
  },
  lastActiveAt: {
    type: "date",
    label: "Last active",
    aliases: ["lastactive", "lastactiveat", "lastseen", "lastseenat", "lastlogin", "lastloginat", "lastactivity", "lastactivitydate", "lastusage", "lastsession", "recentactivity", "lastevent"],
    hints: ["lastactive", "lastseen", "lastlogin", "lastactivity", "lastsession"],
  },
  healthScore: {
    type: "number",
    label: "Health score",
    aliases: ["healthscore", "health", "accounthealth", "customerhealth", "healthindex", "score", "satisfaction", "csat"],
    hints: ["health", "csat", "satisfaction"],
  },
  supportTickets: {
    type: "number",
    label: "Support tickets",
    aliases: ["supporttickets", "tickets", "ticketcount", "supportcases", "cases", "complaints", "issues", "escalations", "supportrequests", "opentickets"],
    hints: ["ticket", "case", "complaint", "escalation", "support"],
  },
  featureUsagePct: {
    type: "percent",
    label: "Feature usage %",
    aliases: ["featureusage", "featureusagepct", "usage", "usagepct", "usagepercent", "adoption", "adoptionrate", "featureadoption", "utilisation", "utilization"],
    hints: ["usage", "adoption", "utilis", "utiliz"],
  },
  loginFrequency: {
    type: "number",
    label: "Logins / month",
    aliases: ["loginfrequency", "logins", "logincount", "sessions", "sessioncount", "monthlylogins", "visits", "activedays", "loginspermonth"],
    hints: ["login", "session", "visit", "activedays"],
  },
  npsScore: {
    type: "number",
    label: "NPS (0–10)",
    aliases: ["nps", "npsscore", "netpromoterscore", "promoterscore", "rating"],
    hints: ["nps", "promoter"],
  },
  externalId: {
    type: "string",
    label: "Customer ID",
    aliases: ["id", "externalid", "customerid", "accountid", "userid", "clientid", "recordid", "uuid", "reference"],
    hints: ["id", "reference", "uuid"],
  },
};

export const FIELD_KEYS = Object.keys(FIELDS) as Field[];
export type Mapping = Partial<Record<Field, string>>;

/* ------------------------------- CSV ------------------------------- */

/** RFC 4180-ish: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (nonEmpty.length < 2) throw new Error("The file needs a header row and at least one customer.");
  const headers = nonEmpty[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  return nonEmpty.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}

/* ----------------------------- Detection ----------------------------- */

const normalizeHeader = (h: string) => h.toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CURRENCY_RE = /^[\s$€£₹¥]*-?[\d,]+(\.\d+)?\s*(usd|eur|gbp|inr)?$/i;
const share = (values: string[], test: (v: string) => boolean) =>
  values.length > 0 && values.filter(test).length / values.length > 0.7;

function typeMatches(type: FieldType, values: string[]): boolean {
  if (type === "string") return true;
  if (type === "date")
    return share(values, (v) => !(/^\d+$/.test(v) && v.length !== 8) && parseDate(v) !== null);
  return share(values, (v) => CURRENCY_RE.test(v) || /^-?\d+(\.\d+)?%?$/.test(v));
}

function scoreColumn(header: string, samples: string[], field: Field): number {
  const spec = FIELDS[field];
  const norm = normalizeHeader(header);
  if (!norm) return 0;
  let score = 0;
  const idx = spec.aliases.indexOf(norm);
  if (idx === 0) score = 1;
  else if (idx > 0) score = 0.95 - Math.min(idx, 8) * 0.02;
  else if (spec.aliases.some((a) => norm === a.replace(/s$/, "") || norm + "s" === a)) score = 0.9;
  else if (spec.hints?.some((h) => norm.includes(h))) score = 0.6;
  else if (spec.aliases.some((a) => a.length > 4 && norm.includes(a))) score = 0.55;
  if (score === 0) return 0;
  if (field === "email" && share(samples, (v) => EMAIL_RE.test(v))) return Math.max(score, 0.99);
  if (!typeMatches(spec.type, samples)) score *= 0.35;
  return score;
}

/** Best column for each field, greedy on confidence so no column is used twice. */
export function detectMapping(rows: Record<string, string>[]): Mapping {
  const headers = Object.keys(rows[0] ?? {});
  const candidates: { header: string; field: Field; score: number }[] = [];
  for (const header of headers) {
    const samples = rows.slice(0, 50).map((r) => r[header]).filter(Boolean);
    for (const field of FIELD_KEYS) {
      const score = scoreColumn(header, samples, field);
      if (score >= 0.5) candidates.push({ header, field, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const mapping: Mapping = {};
  const taken = new Set<string>();
  for (const c of candidates) {
    if (mapping[c.field] || taken.has(c.header)) continue;
    mapping[c.field] = c.header;
    taken.add(c.header);
  }
  return mapping;
}

/* ------------------------------ Coercion ------------------------------ */

export function parseNumber(value: string | undefined): number | null {
  if (value == null || value === "") return null;
  const cleaned = value.trim().replace(/[$€£₹¥,\s]/g, "").replace(/(usd|eur|gbp|inr)$/i, "").replace(/%$/, "");
  if (cleaned === "" || cleaned === "-") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Percentages arrive as 0–1 ratios or 0–100 values depending on the source. */
export function parsePercent(value: string | undefined): number | null {
  const n = parseNumber(value);
  if (n === null) return null;
  const scaled = n > 0 && n <= 1 && !String(value).includes("%") ? n * 100 : n;
  return Math.min(Math.max(scaled, 0), 100);
}

export function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const raw = value.trim();
  if (/^\d{10}$/.test(raw)) return new Date(Number(raw) * 1000);
  if (/^\d{13}$/.test(raw)) return new Date(Number(raw));
  // MM/DD/YYYY, or DD/MM/YYYY when the first part cannot be a month.
  const slash = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slash) {
    const [a, b, y] = [Number(slash[1]), Number(slash[2]), Number(slash[3])];
    const [month, day] = a > 12 ? [b, a] : [a, b];
    const d = new Date(y, month - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

const PLAN_SYNONYMS: { plan: string; patterns: RegExp[] }[] = [
  { plan: "enterprise", patterns: [/enterprise/i, /platinum/i, /premium\s*plus/i, /custom/i, /unlimited/i, /scale/i, /tier\s*4/i] },
  { plan: "pro", patterns: [/^pro/i, /professional/i, /business/i, /premium/i, /gold/i, /growth/i, /advanced/i, /plus/i, /team/i, /tier\s*3/i] },
  { plan: "starter", patterns: [/starter/i, /basic/i, /standard/i, /silver/i, /essential/i, /lite/i, /individual/i, /personal/i, /tier\s*2/i] },
  { plan: "free", patterns: [/free/i, /trial/i, /freemium/i, /none/i, /bronze/i, /tier\s*1/i, /^0$/] },
];

/** Whatever a company calls its tiers, onto the model's four; price bands as a fallback. */
export function normalizePlan(value: string | undefined, mrr: number): string {
  const raw = (value ?? "").trim();
  if (raw) for (const { plan, patterns } of PLAN_SYNONYMS) if (patterns.some((p) => p.test(raw))) return plan;
  if (mrr >= 500) return "enterprise";
  if (mrr >= 100) return "pro";
  if (mrr > 0) return "starter";
  return "free";
}

/* ------------------------------ Rows ------------------------------ */

export interface ChurnCustomer extends ChurnCustomerInput {
  name: string;
  email: string | null;
  company: string | null;
  originalPlan: string | null;
  lastActiveAt: string | null;
}

export interface NormalizeResult {
  customers: ChurnCustomer[];
  skipped: { row: number; reason: string }[];
  /** The date "days since" is counted from. */
  asOf: string;
}

const DAY = 86_400_000;

/**
 * Applies a mapping. `asOf` defaults to today; the bundled sample passes its own
 * export date so its numbers don't drift as time passes.
 */
export function normalizeRows(rows: Record<string, string>[], mapping: Mapping, asOf = new Date()): NormalizeResult {
  const get = (row: Record<string, string>, f: Field) => (mapping[f] ? row[mapping[f]!] : undefined);
  const mrrHeader = mapping.mrr ? normalizeHeader(mapping.mrr) : "";
  const annual = /arr|annual|yearly/.test(mrrHeader);
  const since = (d: Date | null) => (d ? Math.max(0, Math.floor((asOf.getTime() - d.getTime()) / DAY)) : null);

  const customers: ChurnCustomer[] = [];
  const skipped: NormalizeResult["skipped"] = [];
  const seen = new Set<string>();

  rows.forEach((row, i) => {
    const email = (get(row, "email") ?? "").toLowerCase() || null;
    const externalId = get(row, "externalId") || null;
    const company = get(row, "company") || null;
    const name = get(row, "name") || company || email?.split("@")[0] || externalId || `Customer ${i + 1}`;
    const id = externalId ?? email ?? `${name}-${i + 1}`;
    if (seen.has(id)) {
      skipped.push({ row: i + 2, reason: `Duplicate customer "${id}"` });
      return;
    }
    seen.add(id);

    const mrrRaw = parseNumber(get(row, "mrr"));
    const mrr = Math.round(Math.max(mrrRaw === null ? 0 : annual ? mrrRaw / 12 : mrrRaw, 0) * 100) / 100;
    const lastActive = parseDate(get(row, "lastActiveAt"));
    const originalPlan = get(row, "plan") || null;

    customers.push({
      id,
      name,
      email,
      company,
      originalPlan,
      plan: normalizePlan(originalPlan ?? undefined, mrr),
      mrr,
      lastActiveAt: lastActive ? lastActive.toISOString() : null,
      daysSinceSignup: since(parseDate(get(row, "signupDate"))),
      daysSinceActive: since(lastActive),
      healthScore: parsePercent(get(row, "healthScore")),
      supportTickets: parseNumber(get(row, "supportTickets")),
      featureUsagePct: parsePercent(get(row, "featureUsagePct")),
      loginFrequency: parseNumber(get(row, "loginFrequency")),
      npsScore: parseNumber(get(row, "npsScore")),
    });
  });

  return { customers, skipped, asOf: asOf.toISOString() };
}
