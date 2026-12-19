import { test } from "node:test";
import assert from "node:assert/strict";
import { looksPersonal, normalise } from "../src/lib/event-store.ts";

test("personal data is dropped from props and paths", () => {
  const e = normalise(
    { site: "s", name: "lead", path: "/thanks?email=a@b.com", props: { email: "a@b.com", phone_number: "999", plan: "pro", note: "write to me@x.io", total: 12 } },
    "IN",
  )!;
  assert.deepEqual(e.props, { plan: "pro", total: 12 });
  assert.deepEqual(e.redacted?.sort(), ["email", "note", "phone_number"]);
  assert.equal(e.path, "/thanks");
  assert.equal(looksPersonal("first_name", "Ann"), true);
  assert.equal(looksPersonal("transaction_id", "T-2026-0001"), false);
});

test("ecommerce payloads are kept, unknown fields and bad types dropped", () => {
  const e = normalise(
    {
      name: "purchase",
      ecommerce: { currency: "INR", value: 2499, transaction_id: "T1", hacker: "x", items: [{ item_id: "A", price: "free", quantity: 1, evil: true }] },
    },
    "",
  )!;
  assert.deepEqual(e.ecommerce, { currency: "INR", value: 2499, transaction_id: "T1", items: [{ item_id: "A", quantity: 1 }] });
  assert.equal(e.props.value, 2499);
});

test("invalid event names are rejected", () => {
  assert.equal(normalise({ name: "drop table;" }, ""), null);
  assert.equal(normalise({ name: "" }, ""), null);
});
