import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEcommerce, ECOM_FLOW, type CartLine, type EcomEvent, type Fault } from "../src/lib/ga4-ecommerce.ts";
import { audit, eventStatus, retest, validate, type QaEvent } from "../src/lib/tracking-qa.ts";

const CART: CartLine[] = [{ item_id: "LAMP_001", quantity: 1 }, { item_id: "MUG_014", quantity: 2 }];
let clock = 1_000_000;

function journey(session: string, faults: Fault[] = [], opts: { tx?: string; utm?: Record<string, string> } = {}): QaEvent[] {
  const f = new Set(faults);
  return ECOM_FLOW.filter((n) => !(f.has("skip-checkout") && n === "begin_checkout")).map((name: EcomEvent, i) => {
    clock += 1000;
    return {
      id: `${session}-${i}`,
      name,
      session,
      ts: clock,
      receivedAt: clock,
      utm: i === 0 ? (opts.utm ?? { source: "google", medium: "cpc", campaign: "spring_sale" }) : {},
      ecommerce: buildEcommerce(name, CART, { faults: f, transactionId: opts.tx ?? `T_${session}` }),
    };
  });
}

const failing = (events: QaEvent[]) =>
  audit(events)
    .filter((r) => r.status === "fail")
    .map((r) => r.rule.id)
    .sort();

test("a clean journey passes every rule", () => {
  const events = journey("s1");
  assert.deepEqual(validate(events), []);
  const results = audit(events);
  assert.ok(results.every((r) => r.status === "pass"), JSON.stringify(results.filter((r) => r.status !== "pass")));
});

test("value of a clean journey is the item total: 2499 + 2 × 899", () => {
  const purchase = journey("s1b").at(-1)!;
  assert.equal(purchase.ecommerce!.value, 4297);
  assert.equal(purchase.ecommerce!.currency, "INR");
});

test("each injected fault trips exactly its own rule", () => {
  const cases: [Fault, string][] = [
    ["wrong-currency", "currency"],
    ["missing-item-id", "item-id"],
    ["value-mismatch", "purchase-value"],
    ["skip-checkout", "sequence"],
  ];
  for (const [fault, rule] of cases) {
    assert.deepEqual(failing(journey("f-" + fault, [fault])), [rule], fault);
  }
});

test("duplicate transaction is caught on the second purchase only", () => {
  const events = [...journey("a", [], { tx: "T1" }), ...journey("b", [], { tx: "T1" })];
  const dup = validate(events).filter((i) => i.rule === "duplicate-transaction");
  assert.equal(dup.length, 1);
  assert.equal(dup[0].eventId, "b-5");
});

test("UTM tags without a campaign are flagged; untagged direct traffic is not", () => {
  assert.deepEqual(failing(journey("u1", [], { utm: { source: "google", medium: "cpc" } })), ["attribution"]);
  assert.deepEqual(failing(journey("u2", [], { utm: {} })), []);
});

test("missing required parameters and bad names are errors", () => {
  const e: QaEvent = { id: "x", name: "purchase", session: "s", ts: 1, receivedAt: 1, ecommerce: { currency: "INR", value: 10, items: [] } };
  const issues = validate([e]);
  assert.ok(issues.some((i) => i.rule === "required-params" && i.message.includes("transaction_id") && i.message.includes("items")));
  assert.equal(eventStatus(issues).get("x"), "fail");
  const bad = validate([{ id: "y", name: "Add To Cart", session: "s", ts: 1, receivedAt: 1 }]);
  assert.equal(bad[0].rule, "event-name");
});

test("legacy custom names point at their GA4 equivalent", () => {
  const [issue] = validate([{ id: "z", name: "order_completed", session: "s", ts: 1, receivedAt: 1 }]);
  assert.match(issue.message, /"purchase"/);
});

test("a currency change inside one session is flagged", () => {
  const events = journey("c1");
  events[3].ecommerce!.currency = "USD";
  assert.ok(validate(events).some((i) => i.rule === "currency" && /changed/.test(i.message)));
});

test("rules with nothing to check report not-tested, not pass", () => {
  const results = audit([{ id: "p", name: "page_view", session: "s", ts: 1, receivedAt: 1 }]);
  assert.equal(results.find((r) => r.rule.id === "duplicate-transaction")!.status, "not-tested");
  assert.equal(results.find((r) => r.rule.id === "event-name")!.status, "pass");
});

test("retest: awaiting until new events, verified after a fix, regressed if the bug persists", () => {
  const before = journey("r1", ["wrong-currency"]);
  const resolvedAt = clock;
  assert.equal(retest("currency", before, resolvedAt).state, "awaiting-retest");
  assert.equal(retest("currency", [...before, ...journey("r2")], resolvedAt).state, "verified");
  const r = retest("currency", [...before, ...journey("r3", ["wrong-currency"])], resolvedAt);
  assert.equal(r.state, "regressed");
  assert.ok(r.failed > 0);
});
