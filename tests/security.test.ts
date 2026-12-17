import { test } from "node:test";
import assert from "node:assert/strict";
import { accessMode, accessToken, canRead, checkKey } from "../src/lib/access.ts";
import { looksPersonal, normalise } from "../src/lib/event-store.ts";

const env = process.env as Record<string, string | undefined>;
function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const saved = Object.fromEntries(Object.keys(vars).map((k) => [k, env[k]]));
  Object.assign(env, vars);
  for (const [k, v] of Object.entries(vars)) if (v === undefined) delete env[k];
  try {
    fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete env[k];
    else env[k] = v;
  }
}
const req = (headers: Record<string, string> = {}) => new Request("https://x.test/api/events", { headers });

test("production with no key locks reads", () => {
  withEnv({ NODE_ENV: "production", SIGNALFLOW_ACCESS_KEY: undefined, SIGNALFLOW_PUBLIC_READ: undefined }, () => {
    assert.equal(accessMode(), "unconfigured");
    assert.equal(canRead(req()), false);
  });
});

test("development with no key is open; public flag opens production", () => {
  withEnv({ NODE_ENV: "development", SIGNALFLOW_ACCESS_KEY: undefined, SIGNALFLOW_PUBLIC_READ: undefined }, () => assert.equal(canRead(req()), true));
  withEnv({ NODE_ENV: "production", SIGNALFLOW_ACCESS_KEY: undefined, SIGNALFLOW_PUBLIC_READ: "true" }, () => assert.equal(canRead(req()), true));
});

test("with a key: cookie hash or bearer key unlocks, anything else doesn't", () => {
  withEnv({ NODE_ENV: "production", SIGNALFLOW_ACCESS_KEY: "correct horse battery staple", SIGNALFLOW_PUBLIC_READ: undefined }, () => {
    assert.equal(canRead(req()), false);
    assert.equal(canRead(req({ cookie: `sf_access=${accessToken()}` })), true);
    assert.equal(canRead(req({ cookie: `sf_access=${accessToken("wrong")}` })), false);
    assert.equal(canRead(req({ cookie: "sf_access=correct horse battery staple" })), false, "raw key in cookie is not accepted");
    assert.equal(canRead(req({ authorization: "Bearer correct horse battery staple" })), true);
    assert.equal(canRead(req({ authorization: "Bearer nope" })), false);
    assert.equal(checkKey(" correct horse battery staple "), true);
  });
});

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
