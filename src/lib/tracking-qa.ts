/**
 * Tracking QA: validates collected events against the tracking plan.
 *
 * Pure functions, so the same rules run in the browser, in tests and (later)
 * on the server. Each rule reports per-event issues; the audit rolls them up
 * into pass/fail per rule, and per-event status for the inspector.
 */

import {
  ECOM_FLOW,
  LEGACY_NAMES,
  PREREQUISITE,
  REQUIRED_PARAMS,
  isEcomEvent,
  itemsValue,
  type Ecommerce,
} from "./ga4-ecommerce.ts";

export interface QaEvent {
  id: string;
  name: string;
  session: string;
  ts: number;
  receivedAt: number;
  path?: string;
  referrer?: string;
  utm?: Record<string, string>;
  ecommerce?: Ecommerce;
}

export type Severity = "error" | "warning";

export type RuleId =
  | "event-name"
  | "required-params"
  | "item-id"
  | "currency"
  | "duplicate-transaction"
  | "purchase-value"
  | "sequence"
  | "attribution";

export interface Rule {
  id: RuleId;
  label: string;
  severity: Severity;
  description: string;
}

export const RULES: Rule[] = [
  { id: "event-name", label: "Event names follow GA4 conventions", severity: "error", description: "snake_case, starts with a letter, at most 40 characters, no reserved prefix. Old custom names are flagged with their GA4 equivalent." },
  { id: "required-params", label: "Required ecommerce parameters present", severity: "error", description: "Each ecommerce event carries the parameters GA4 needs, e.g. purchase needs transaction_id, currency, value and items." },
  { id: "item-id", label: "Every item has an item_id", severity: "error", description: "Items without item_id can't be joined to the product catalogue or item reports." },
  { id: "currency", label: "Currency is a valid ISO 4217 code", severity: "error", description: "Three upper-case letters, the same within a session. GA4 drops revenue with an invalid currency." },
  { id: "duplicate-transaction", label: "No duplicate transactions", severity: "error", description: "A transaction_id is only sent once; repeats double-count revenue." },
  { id: "purchase-value", label: "Value matches the items", severity: "error", description: "value equals the sum of price × quantity − discount (shipping and tax are sent separately)." },
  { id: "sequence", label: "Events arrive in a valid order", severity: "warning", description: "Within a session, checkout follows add_to_cart and purchase follows begin_checkout." },
  { id: "attribution", label: "Campaign links are fully tagged", severity: "warning", description: "When UTM parameters are used, utm_source, utm_medium and utm_campaign are all present." },
];

export interface Issue {
  rule: RuleId;
  severity: Severity;
  eventId: string;
  message: string;
}

export type EventStatus = "pass" | "warning" | "fail";

/** ISO 4217 codes the demo and most stores use; anything else of the right shape is a warning-free pass. */
const ISO_SHAPE = /^[A-Z]{3}$/;
const RESERVED_PREFIX = /^(ga_|google_|firebase_)/;
const PAID_MEDIUMS = new Set(["cpc", "ppc", "paid", "paid_social", "paidsocial", "display", "email", "affiliate"]);

const has = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);

/** Runs every rule over the events (any order) and returns the issues found. */
export function validate(events: QaEvent[]): Issue[] {
  const issues: Issue[] = [];
  const push = (rule: RuleId, e: QaEvent, message: string) =>
    issues.push({ rule, severity: RULES.find((r) => r.id === rule)!.severity, eventId: e.id, message });

  const ordered = [...events].sort((a, b) => a.ts - b.ts || a.receivedAt - b.receivedAt);
  const seenTx = new Map<string, string>();
  const sessionCurrency = new Map<string, string>();
  const sessionSeen = new Map<string, Set<string>>();
  const sessionFirst = new Map<string, QaEvent>();

  for (const e of ordered) {
    const ec = e.ecommerce;

    // Event names.
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(e.name) || RESERVED_PREFIX.test(e.name) || e.name !== e.name.toLowerCase()) {
      push("event-name", e, `"${e.name}" isn't a valid GA4 event name.`);
    } else if (LEGACY_NAMES[e.name]) {
      push("event-name", e, `"${e.name}" is a custom name; GA4 recommends "${LEGACY_NAMES[e.name]}".`);
    }

    if (isEcomEvent(e.name)) {
      // Required parameters.
      const missing = REQUIRED_PARAMS[e.name].filter((p) => !has(ec?.[p]));
      if (missing.length) push("required-params", e, `${e.name} is missing ${missing.join(", ")}.`);

      // Items.
      const items = ec?.items ?? [];
      const noId = items.filter((i) => !has(i.item_id));
      if (noId.length) push("item-id", e, `${noId.length} of ${items.length} item${items.length === 1 ? "" : "s"} has no item_id.`);

      // Currency.
      if (has(ec?.currency)) {
        const cur = String(ec!.currency);
        if (!ISO_SHAPE.test(cur)) push("currency", e, `"${cur}" isn't an ISO 4217 code (expected e.g. "INR").`);
        else {
          const prev = sessionCurrency.get(e.session);
          if (prev && prev !== cur) push("currency", e, `Currency changed from ${prev} to ${cur} within the session.`);
          else sessionCurrency.set(e.session, cur);
        }
      }

      // Value vs items.
      if (has(ec?.value) && items.length && items.every((i) => typeof i.price === "number")) {
        const expected = itemsValue(items);
        if (Math.abs(Number(ec!.value) - expected) > 0.01) {
          push("purchase-value", e, `value is ${ec!.value} but the items add up to ${expected}.`);
        }
      }
      if (e.name === "purchase" && has(ec?.value) && !(Number(ec!.value) > 0)) {
        push("purchase-value", e, `purchase value must be greater than 0, got ${ec!.value}.`);
      }

      // Duplicate transactions.
      if (e.name === "purchase" && has(ec?.transaction_id)) {
        const tx = String(ec!.transaction_id);
        if (seenTx.has(tx)) push("duplicate-transaction", e, `transaction_id ${tx} was already sent.`);
        else seenTx.set(tx, e.id);
      }

      // Sequence.
      const need = PREREQUISITE[e.name];
      const seen = sessionSeen.get(e.session) ?? new Set<string>();
      if (need && !seen.has(need)) push("sequence", e, `${e.name} arrived before any ${need} in this session.`);
    }

    // Attribution, checked once on the first event of each session.
    if (!sessionFirst.has(e.session)) {
      sessionFirst.set(e.session, e);
      const utm = e.utm ?? {};
      if (Object.keys(utm).length) {
        const lacking = ["source", "medium", "campaign"].filter((k) => !utm[k]);
        const paid = PAID_MEDIUMS.has((utm.medium ?? "").toLowerCase());
        if (lacking.length && (paid || lacking.length < 3)) {
          push("attribution", e, `Landing URL has UTM tags but no utm_${lacking.join(", utm_")}.`);
        }
      }
    }

    const seen = sessionSeen.get(e.session) ?? new Set<string>();
    seen.add(e.name);
    sessionSeen.set(e.session, seen);
  }
  return issues;
}

export function eventStatus(issues: Issue[]): Map<string, EventStatus> {
  const out = new Map<string, EventStatus>();
  for (const i of issues) {
    const cur = out.get(i.eventId);
    if (i.severity === "error") out.set(i.eventId, "fail");
    else if (cur !== "fail") out.set(i.eventId, "warning");
  }
  return out;
}

/** Events a rule actually applies to, so "passed" means "checked and fine", not "nothing to check". */
export function ruleApplies(rule: RuleId, e: QaEvent): boolean {
  switch (rule) {
    case "event-name":
      return true;
    case "required-params":
    case "currency":
      return isEcomEvent(e.name);
    case "item-id":
      return isEcomEvent(e.name) && (e.ecommerce?.items?.length ?? 0) > 0;
    case "purchase-value":
      return isEcomEvent(e.name) && has(e.ecommerce?.value);
    case "duplicate-transaction":
      return e.name === "purchase";
    case "sequence":
      return isEcomEvent(e.name) && !!PREREQUISITE[e.name];
    case "attribution":
      return Object.keys(e.utm ?? {}).length > 0;
  }
}

export interface RuleResult {
  rule: Rule;
  checked: number;
  failed: number;
  issues: Issue[];
  status: "pass" | "fail" | "not-tested";
}

export function audit(events: QaEvent[], issues = validate(events)): RuleResult[] {
  return RULES.map((rule) => {
    const ruleIssues = issues.filter((i) => i.rule === rule.id);
    const checked = events.filter((e) => ruleApplies(rule.id, e)).length;
    const failed = new Set(ruleIssues.map((i) => i.eventId)).size;
    return {
      rule,
      checked,
      failed,
      issues: ruleIssues,
      status: failed ? "fail" : checked ? "pass" : "not-tested",
    };
  });
}

/**
 * Resolve → retest. After an analyst marks a rule resolved at `resolvedAt`,
 * only events received after that moment count: if any of them still break
 * the rule it has regressed; if some were checked cleanly it is verified.
 */
export type ResolutionState = "open" | "awaiting-retest" | "verified" | "regressed";

export function retest(rule: RuleId, events: QaEvent[], resolvedAt: number): { state: ResolutionState; checked: number; failed: number } {
  // Validate with full history so duplicates and sequences see earlier events,
  // then judge only the events that arrived after the fix.
  const issues = validate(events).filter((i) => i.rule === rule);
  const after = events.filter((e) => e.receivedAt > resolvedAt && ruleApplies(rule, e));
  const afterIds = new Set(after.map((e) => e.id));
  const failed = new Set(issues.filter((i) => afterIds.has(i.eventId)).map((i) => i.eventId)).size;
  if (!after.length) return { state: "awaiting-retest", checked: 0, failed: 0 };
  return { state: failed ? "regressed" : "verified", checked: after.length, failed };
}

export const FLOW = ECOM_FLOW;
