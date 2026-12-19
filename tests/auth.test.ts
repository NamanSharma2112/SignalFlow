import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decrypt,
  DUMMY_HASH,
  encrypt,
  hashPassword,
  hashToken,
  newSiteId,
  newToken,
  normaliseDomain,
  normaliseEmail,
  originMatches,
  passwordProblem,
  sameOrigin,
  verifyPassword,
} from "../src/lib/auth/core.ts";

test("passwords: hashed with a salt, verified, wrong ones rejected", async () => {
  const a = await hashPassword("correct horse battery");
  const b = await hashPassword("correct horse battery");
  assert.match(a, /^scrypt\$16384\$8\$1\$/);
  assert.notEqual(a, b, "each hash has its own salt");
  assert.equal(await verifyPassword("correct horse battery", a), true);
  assert.equal(await verifyPassword("correct horse batterz", a), false);
  assert.equal(await verifyPassword("anything", null), false);
  assert.equal(await verifyPassword("anything", "md5$abc"), false);
  assert.equal(await verifyPassword("anything", DUMMY_HASH), false, "the timing-equaliser hash never matches");
});

test("password rules", () => {
  assert.equal(passwordProblem("short"), "Use at least 10 characters.");
  assert.match(passwordProblem("aaaaaaaaaaaa") ?? "", /easy/);
  assert.match(passwordProblem("password123") ?? "", /easy/);
  assert.equal(passwordProblem("x".repeat(201)), "Use at most 200 characters.");
  assert.equal(passwordProblem("tangerine-orbit-42"), null);
});

test("session tokens: random, and only their hash is comparable", () => {
  const t = newToken();
  assert.equal(t.length, 43);
  assert.notEqual(t, newToken());
  assert.equal(hashToken(t), hashToken(t));
  assert.notEqual(hashToken(t), t);
});

test("encryption round-trips and detects tampering or the wrong key", () => {
  const secret = "s".repeat(40);
  const sealed = encrypt('{"private_key":"x"}', secret);
  assert.ok(!sealed.includes("private_key"));
  assert.equal(decrypt(sealed, secret), '{"private_key":"x"}');
  assert.throws(() => decrypt(sealed, "t".repeat(40)));
  const parts = sealed.split(".");
  parts[3] = Buffer.from("tampered").toString("base64url");
  assert.throws(() => decrypt(parts.join("."), secret));
});

test("emails and domains are normalised", () => {
  assert.equal(normaliseEmail("  Ana@Example.COM "), "ana@example.com");
  assert.equal(normaliseEmail("not-an-email"), null);
  assert.equal(normaliseEmail("a@b"), null);
  assert.equal(normaliseDomain("https://www.Shop.example.com/path?q=1"), "shop.example.com");
  assert.equal(normaliseDomain("localhost:3000"), "localhost");
  assert.equal(normaliseDomain(""), "");
  assert.equal(normaliseDomain("not a domain"), null);
});

test("collector origin check: domain and subdomains only", () => {
  assert.equal(originMatches("https://shop.example.com", "shop.example.com"), true);
  assert.equal(originMatches("https://www.shop.example.com", "shop.example.com"), true);
  assert.equal(originMatches("https://eu.shop.example.com", "shop.example.com"), true);
  assert.equal(originMatches("https://evil.com", "shop.example.com"), false);
  assert.equal(originMatches("https://shop.example.com.evil.com", "shop.example.com"), false);
  assert.equal(originMatches("https://anything.test", ""), true, "no domain set: any origin");
  assert.equal(originMatches("null", "shop.example.com"), false);
});

test("CSRF: writes need a same-origin Origin or Referer", () => {
  const req = (h: Record<string, string>) => new Request("https://app.test/api/sites", { method: "POST", headers: { host: "app.test", ...h } });
  assert.equal(sameOrigin(req({ origin: "https://app.test" })), true);
  assert.equal(sameOrigin(req({ referer: "https://app.test/account" })), true);
  assert.equal(sameOrigin(req({ origin: "https://evil.test" })), false);
  assert.equal(sameOrigin(req({})), false);
});

test("site IDs are unguessable and URL-safe", () => {
  const ids = new Set(Array.from({ length: 200 }, newSiteId));
  assert.equal(ids.size, 200);
  for (const id of ids) assert.match(id, /^sf_[a-z2-9]{12}$/);
});
