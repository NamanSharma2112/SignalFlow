import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CodeBlock } from "@/components/site/code-block";
import { PageHero } from "@/components/site/page-hero";
import { ECOM_FLOW, REQUIRED_PARAMS, type EcomEvent } from "@/lib/ga4-ecommerce";
import { fmtRate, funnelSteps } from "@/lib/funnel-math";
import { analyse } from "@/lib/stats";
import { RULES } from "@/lib/tracking-qa";

const TOC = [
  { id: "problem", label: "1. The problem" },
  { id: "architecture", label: "2. Architecture" },
  { id: "taxonomy", label: "3. Event taxonomy" },
  { id: "implementation", label: "4. Implementation" },
  { id: "qa", label: "5. Tracking QA" },
  { id: "funnel", label: "6. Funnel analysis" },
  { id: "experiments", label: "7. Experimentation" },
  { id: "limitations", label: "8. Limitations" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-dashed border-foreground/15 py-12 first:border-0 first:pt-0">
      <h2 className="font-heading text-3xl tracking-tight md:text-4xl">
        <a href={`#${id}`} className="hover:text-signal">
          {title}
        </a>
      </h2>
      <div className="mt-5 space-y-5 text-[15px] leading-relaxed text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-foreground [&_strong]:font-medium [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

function Figure({ src, alt, caption, width, height }: { src: string; alt: string; caption: ReactNode; width: number; height: number }) {
  return (
    <figure className="overflow-hidden rounded-xl border bg-card">
      <Image src={src} alt={alt} width={width} height={height} sizes="(min-width: 1024px) 760px, 100vw" className="h-auto w-full" />
      <figcaption className="border-t border-dashed px-4 py-2.5 text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[560px] text-left text-[13px]">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-foreground">
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-dashed last:border-0 align-top">
              {r.map((c, j) => (
                <td key={j} className="px-4 py-2.5">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Architecture diagram                                                 */
/* ------------------------------------------------------------------ */

type Box = { x: number; y: number; w: number; h: number; title: string; sub: string; dashed?: boolean; accent?: boolean };

const BOXES: Record<string, Box> = {
  page: { x: 16, y: 136, w: 184, h: 72, title: "Store page", sub: "view_item … purchase", accent: true },
  dl: { x: 256, y: 32, w: 196, h: 64, title: "window.dataLayer", sub: "{ event, ecommerce }" },
  gtm: { x: 508, y: 32, w: 196, h: 64, title: "Google Tag Manager", sub: "Custom event → GA4 tag", dashed: true },
  ga4: { x: 760, y: 32, w: 184, h: 64, title: "GA4 property", sub: "Reports · DebugView", dashed: true },
  collect: { x: 256, y: 216, w: 196, h: 64, title: "POST /api/collect", sub: "validate · redact · limit" },
  db: { x: 508, y: 216, w: 196, h: 64, title: "Turso (libSQL)", sub: "events table" },
  api: { x: 760, y: 168, w: 184, h: 64, title: "/api/events", sub: "Inspector · 8 QA rules" },
  live: { x: 760, y: 256, w: 184, h: 64, title: "/api/live", sub: "aggregate() → dashboards" },
};

const ARROWS: [string, string, boolean?][] = [
  ["page", "dl"],
  ["page", "collect"],
  ["dl", "gtm", true],
  ["gtm", "ga4", true],
  ["collect", "db"],
  ["db", "api"],
  ["db", "live"],
];

function ArchitectureDiagram() {
  const right = (b: Box) => [b.x + b.w, b.y + b.h / 2] as const;
  const left = (b: Box) => [b.x, b.y + b.h / 2] as const;
  return (
    <figure className="overflow-hidden rounded-xl border bg-card p-4">
      <svg viewBox="0 0 960 336" role="img" aria-labelledby="arch-title" className="h-auto w-full text-foreground">
        <title id="arch-title">
          Store page pushes to the dataLayer, read by Google Tag Manager and sent to GA4, and sends the same event to SignalFlow&apos;s collector, which stores it in
          Turso; the inspector, QA rules and dashboards read from there.
        </title>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="fill-foreground/50" />
          </marker>
        </defs>
        <text x="256" y="18" className="fill-muted-foreground font-mono text-[11px]">
          GTM PATH (DOCUMENTED, NOT WIRED IN THE DEMO)
        </text>
        <text x="256" y="324" className="fill-muted-foreground font-mono text-[11px]">
          SIGNALFLOW PATH (RUNNING)
        </text>
        {ARROWS.map(([a, b, dashed]) => {
          const [x1, y1] = right(BOXES[a]);
          const [x2, y2] = left(BOXES[b]);
          const mx = (x1 + x2) / 2;
          return (
            <path
              key={a + b}
              d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2 - 2} ${y2}`}
              fill="none"
              className="stroke-foreground/40"
              strokeWidth={1.5}
              strokeDasharray={dashed ? "5 5" : undefined}
              markerEnd="url(#arrow)"
            />
          );
        })}
        {Object.entries(BOXES).map(([k, b]) => (
          <g key={k}>
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={10}
              className={b.accent ? "fill-signal/10 stroke-signal/50" : "fill-background stroke-foreground/25"}
              strokeWidth={1.25}
              strokeDasharray={b.dashed ? "5 4" : undefined}
            />
            <text x={b.x + 14} y={b.y + b.h / 2 - 4} className="fill-foreground text-[14px] font-medium">
              {b.title}
            </text>
            <text x={b.x + 14} y={b.y + b.h / 2 + 15} className="fill-muted-foreground font-mono text-[11px]">
              {b.sub}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-3 text-xs text-muted-foreground">
        One interaction, two consumers. The dataLayer push is what a GTM container reads; the same payload is posted to SignalFlow&apos;s collector so it can be
        inspected and validated. Solid lines run in the deployed demo; dashed lines are documented setup that needs your own GTM container and GA4 property.
      </figcaption>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Content                                                              */
/* ------------------------------------------------------------------ */

const FIRES_WHEN: Record<EcomEvent, string> = {
  view_item: "Product page is shown",
  add_to_cart: "Add to cart succeeds",
  begin_checkout: "Checkout button on the cart",
  add_shipping_info: "Shipping method submitted",
  add_payment_info: "Payment method submitted",
  purchase: "Order confirmation, once per order",
};

const DATALAYER_JS = `function track(event, ecommerce) {
  window.dataLayer = window.dataLayer || [];
  // Clear the previous object so values never leak between events.
  window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ecommerce });
}

track("add_to_cart", {
  currency: "INR",
  value: 2499,                       // sum of price × quantity
  items: [{
    item_id: "LAMP_001",
    item_name: "Modern Table Lamp",
    item_category: "Lighting",
    price: 2499,
    quantity: 1
  }]
});`;

const STORED_EVENT = `{
  "id": "ee5480dd-1444-4a1d-b460-dd070fc2ea70",
  "site": "signalflow-lab",
  "name": "purchase",
  "visitor": "mxrnqauz9ek9g6",
  "session": "mxrnqqm28t8yqu",
  "path": "/checkout/complete",
  "utm": { "source": "google", "medium": "cpc", "campaign": "festive_sale" },
  "screen": "Desktop",
  "ts": 1797517894936,
  "receivedAt": 1797517894940,
  "ecommerce": {
    "currency": "INR",
    "value": 2499,
    "transaction_id": "T_MXRNQSD4",
    "tax": 449.82,
    "shipping": 99,
    "items": [{
      "item_id": "LAMP_001", "item_name": "Modern Table Lamp",
      "item_brand": "Lumen & Oak", "item_category": "Lighting",
      "price": 2499, "quantity": 1, "index": 0
    }]
  }
}`;

const SQL_FUNNEL = `-- Sessions that reached each ecommerce step, last 30 days
with s as (
  select session,
         max(name = 'view_item')      as viewed,
         max(name = 'add_to_cart')    as carted,
         max(name = 'begin_checkout') as checked_out,
         max(name = 'purchase')       as purchased
  from events
  where site = 'signalflow-lab'
    and ts >= (unixepoch() - 30 * 86400) * 1000
  group by session
)
select sum(viewed)      as view_item,
       sum(carted)      as add_to_cart,
       sum(checked_out) as begin_checkout,
       sum(purchased)   as purchase,
       round(1.0 * sum(carted)    / nullif(sum(viewed), 0), 3) as view_to_cart,
       round(1.0 * sum(purchased) / nullif(sum(viewed), 0), 3) as view_to_purchase
from s;`;

const SQL_DUPES = `-- Transactions sent more than once (double-counted revenue)
select json_extract(extra, '$.ecommerce.transaction_id') as transaction_id,
       count(*)                                      as times_sent,
       sum(json_extract(extra, '$.ecommerce.value')) as revenue_counted
from events
where site = 'signalflow-lab' and name = 'purchase'
group by transaction_id
having count(*) > 1;`;

const SQL_CURRENCY = `-- Ecommerce events whose currency isn't a 3-letter ISO code
select name,
       json_extract(extra, '$.ecommerce.currency') as currency,
       count(*)                                    as events
from events
where site = 'signalflow-lab'
  and name in ('view_item', 'add_to_cart', 'begin_checkout',
               'add_shipping_info', 'add_payment_info', 'purchase')
  and coalesce(json_extract(extra, '$.ecommerce.currency'), '')
      not glob '[A-Z][A-Z][A-Z]'
group by name, currency;`;

const SQL_CAMPAIGN = `-- Revenue by campaign, each transaction counted once
with sessions as (
  select session,
         coalesce(max(json_extract(utm, '$.campaign')), '(not set)') as campaign
  from events
  where site = 'signalflow-lab'
  group by session
),
orders as (
  select json_extract(extra, '$.ecommerce.transaction_id') as transaction_id,
         min(session)                                      as session,
         max(json_extract(extra, '$.ecommerce.value'))     as value
  from events
  where site = 'signalflow-lab' and name = 'purchase'
  group by transaction_id
)
select s.campaign,
       count(distinct s.session) as sessions,
       count(o.transaction_id)   as orders,
       coalesce(sum(o.value), 0) as revenue
from sessions s
left join orders o on o.session = s.session
group by s.campaign
order by revenue desc;`;

const FUNNEL = funnelSteps([
  { name: "Landing", count: 1906 },
  { name: "Product", count: 1123 },
  { name: "Cart", count: 300 },
  { name: "Checkout", count: 170 },
  { name: "Purchase", count: 101 },
]);

const TESTS = [
  { name: "Checkout button", a: [4820, 386], b: [4790, 445] },
  { name: "Product photos", a: [6000, 2400], b: [6000, 2460] },
  { name: "Free-shipping bar", a: [1200, 96], b: [1190, 109] },
].map((t) => ({
  ...t,
  r: analyse({ name: "A", visitors: t.a[0], conversions: t.a[1] }, { name: "B", visitors: t.b[0], conversions: t.b[1] }),
}));

const VERDICT = { winner: "Variant wins", loser: "Variant loses", inconclusive: "Inconclusive", "needs-data": "Needs more data" } as const;
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const pts = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(2)}`;
const n = (v: number) => v.toLocaleString("en-US");

export function CaseStudyPage() {
  return (
    <>
      <PageHero eyebrow="Case study · ecommerce measurement" title="Building an end-to-end growth measurement system with SignalFlow">
        How one product interaction becomes a validated event, a funnel step and a testable hypothesis, and what is still simulated.
      </PageHero>

      <div className="mx-1 mb-12 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4 md:mx-6">
        {[
          ["6", "GA4 ecommerce events"],
          ["8", "automated QA rules"],
          ["35", "unit tests on maths, rules and account security"],
          ["0", "real customers or orders (demo store)"],
        ].map(([k, v]) => (
          <div key={v} className="bg-card px-5 py-4">
            <p className="font-mono text-2xl">{k}</p>
            <p className="mt-1 text-xs text-muted-foreground">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-10 px-1 pb-24 md:grid-cols-[200px_1fr] md:px-6">
        <nav aria-label="On this page" className="md:sticky md:top-20 md:self-start">
          <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">On this page</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {TOC.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="text-muted-foreground transition-colors duration-150 hover:text-foreground">
                  {t.label}
                </a>
              </li>
            ))}
          </ul>
          <Link href="/lab" className="mt-6 inline-block rounded-full bg-foreground px-4 py-2 text-sm text-background">
            Open the lab →
          </Link>
        </nav>

        <article className="min-w-0 max-w-3xl">
          <Section id="problem" title="1. The problem">
            <p>
              Growth decisions are only as good as the events behind them. A store can have dashboards, campaigns and A/B tests and still be wrong about all three
              if <strong>purchase fires twice on reload</strong>, <strong>currency arrives as “inr”</strong>, <strong>items have no ID</strong>, or ad links lose
              their campaign tag. None of these break the site, so nobody notices: revenue is double-counted, products can&apos;t be joined to the catalogue, and paid
              traffic shows up as “(not set)”.
            </p>
            <p>
              The goal was a small, inspectable system that covers the whole path: instrument a store with GA4&apos;s recommended ecommerce events, collect them,
              check every event against a tracking plan, and only then turn the numbers into funnels, recommendations and experiments.
            </p>
            <div>
              <video
                className="w-full rounded-xl border"
                src="/case-study/lab-demo.mp4"
                poster="/case-study/lab-demo-poster.jpg"
                controls
                muted
                playsInline
                preload="none"
              >
                <track kind="captions" />
              </video>
              <p className="mt-2 text-xs">
                34-second screen recording of the Measurement lab: a clean journey passes, two injected bugs fail QA, the analyst marks them resolved, re-runs the
                journey and the retest verifies the fix. No narration.
              </p>
            </div>
          </Section>

          <Section id="architecture" title="2. Architecture">
            <ArchitectureDiagram />
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Tracker.</strong> <code>sf.js</code> (about 2 KB, no cookies) records page views, UTM tags and custom events on any site. The lab&apos;s demo
                store pushes each step to <code>window.dataLayer</code> and posts the same payload to the collector.
              </li>
              <li>
                <strong>Collector.</strong> <code>/api/collect</code> accepts <code>text/plain</code> JSON (no CORS preflight), validates the shape, keeps only
                known ecommerce fields, strips anything that looks like an email, phone number or name, drops query strings from paths, caps payloads at 16 KB
                and rate-limits each IP to 120 events a minute.
              </li>
              <li>
                <strong>Storage.</strong> One <code>events</code> table in Turso (libSQL, SQLite-compatible). The ecommerce object lives in a JSON column, queried
                with <code>json_extract</code>. Events older than the retention period (180 days by default) are deleted. <code>/api/health</code> writes a
                heartbeat and reads back the previous one, so you can see a write from another server instance or an earlier deployment.
              </li>
              <li>
                <strong>Analysis.</strong> <code>/api/events</code> feeds the inspector and the QA rules; <code>/api/live</code> runs a pure{" "}
                <code>aggregate()</code> that turns raw events into session-based daily rows for the funnel, campaign and overview dashboards.
              </li>
              <li>
                <strong>Accounts.</strong> Each user registers their sites and gets a tracking ID; the collector only accepts registered IDs from the
                site&apos;s own domain, and every read is scoped to the signed-in user&apos;s sites. The lab is the exception: each browser can read only its
                own demo-store events.
              </li>
            </ul>
          </Section>

          <Section id="taxonomy" title="3. Event taxonomy">
            <p>
              The store uses GA4&apos;s recommended ecommerce events, so a GTM container and GA4 reports understand them without custom definitions. Each
              customer interaction maps to exactly one event:
            </p>
            <Table
              head={["#", "Event", "Fires when", "Required parameters"]}
              rows={ECOM_FLOW.map((e, i) => [
                <span key="i" className="font-mono text-xs text-muted-foreground">
                  {i + 1}
                </span>,
                <code key="e">{e}</code>,
                FIRES_WHEN[e],
                <span key="p" className="font-mono text-xs">
                  {REQUIRED_PARAMS[e].join(", ")}
                </span>,
              ])}
            />
            <p>
              Every item carries <code>item_id</code>, <code>item_name</code>, <code>price</code> and <code>quantity</code>. <code>value</code> is the sum of
              price × quantity; shipping and tax travel separately on <code>purchase</code>, so value always matches the items. SignalFlow&apos;s older custom
              names (<code>added_to_cart</code>, <code>order_completed</code>…) still count toward the same funnel stages, and QA flags them with their GA4
              equivalent.
            </p>
          </Section>

          <Section id="implementation" title="4. Implementation">
            <h3 className="font-medium text-foreground">JavaScript: the dataLayer push</h3>
            <CodeBlock title="store.js" code={DATALAYER_JS} />
            <h3 className="pt-2 font-medium text-foreground">The stored event</h3>
            <p>A purchase from the demo store, exactly as the collector stored it and the inspector shows it:</p>
            <CodeBlock title="GET /api/events → events[0]" code={STORED_EVENT} />
            <h3 className="pt-2 font-medium text-foreground">GA4 and GTM</h3>
            <p>
              In GTM, one <strong>Custom Event</strong> trigger matches all six names with a regular expression, and one <strong>GA4 Event</strong> tag sends{" "}
              <code>{"{{Event}}"}</code> with “Send Ecommerce data” switched on, so the items array reaches GA4 without mapping each parameter. Data Layer Variables
              for currency, value and transaction_id are there for checks and conditions. The full variable, trigger and tag list, and a preview checklist, are in
              the lab&apos;s <Link href="/lab" className="underline underline-offset-2">GTM setup tab</Link>.
            </p>
            <h3 className="pt-2 font-medium text-foreground">SQL</h3>
            <p>
              These queries run against the same <code>events</code> table (SQLite/libSQL syntax). They were checked on a local copy of the table after recording
              the demo, including the campaign query, whose first draft summed <em>distinct values</em> and undercounted two orders of the same amount.
            </p>
            <CodeBlock title="funnel.sql" code={SQL_FUNNEL} />
            <CodeBlock title="duplicate_transactions.sql" code={SQL_DUPES} />
            <CodeBlock title="invalid_currency.sql" code={SQL_CURRENCY} />
            <CodeBlock title="revenue_by_campaign.sql" code={SQL_CAMPAIGN} />
          </Section>

          <Section id="qa" title="5. Tracking QA">
            <p>Every event the inspector receives is checked against eight rules. Errors break reporting; warnings make it less trustworthy.</p>
            <Table
              head={["Rule", "Severity", "What it checks"]}
              rows={RULES.map((r) => [
                <span key="l" className="font-medium">
                  {r.label}
                </span>,
                <span key="s" className="font-mono text-xs uppercase">
                  {r.severity}
                </span>,
                <span key="d" className="text-muted-foreground">
                  {r.description}
                </span>,
              ])}
            />
            <p>
              Duplicates are found by remembering every <code>transaction_id</code> already seen; malformed events by the parameter, currency and item checks;
              broken journeys by tracking which steps each session has already sent. A rule with nothing to check reports <strong>not tested</strong> rather than
              passing.
            </p>
            <Figure
              src="/case-study/qa-inspector.jpg"
              alt="Event inspector: six events with lower-case currency marked FAIL above a clean journey marked PASS"
              width={784}
              height={578}
              caption="Event inspector after the “lower-case currency” and “wrong purchase value” bugs were switched on. The new session fails; the clean one above it passed."
            />
            <Figure
              src="/case-study/qa-validation-fail.jpg"
              alt="Validation tab reading 6 of 8 checks passed, with the currency rule failing"
              width={784}
              height={578}
              caption="The audit summary drops to 6/8. Each failing rule shows its latest message and a “Mark resolved” action."
            />
            <p>
              <strong>Resolve → retest.</strong> When an analyst marks a rule resolved, only events received <em>after</em> that moment count toward its retest.
              Old failures can&apos;t hide a fix, and old passes can&apos;t hide a regression. If new events still break the rule it is marked regressed; if new
              events were checked and none failed, it is verified.
            </p>
            <Figure
              src="/case-study/qa-validation-verified.jpg"
              alt="Validation tab after retest: both rules verified with six new events checked and none failed"
              width={784}
              height={760}
              caption="After fixing the bugs and re-running the journey, both rules are verified: 6 new events checked, 0 failed."
            />
          </Section>

          <Section id="funnel" title="6. Funnel analysis">
            <p>Funnels count sessions, not raw events: a visitor who views five products in one visit counts once at the product stage. For each step:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Step rate</strong> = sessions at this stage ÷ sessions at the previous stage
              </li>
              <li>
                <strong>Drop-off</strong> = 1 − step rate; <strong>lost</strong> = previous − current
              </li>
              <li>
                <strong>Overall conversion</strong> = last stage ÷ first stage
              </li>
            </ul>
            <p>
              The calculation lives in one tested module. It returns no rate (not 0% or ∞) when the previous stage is zero or missing, and flags a stage larger
              than the one before it, which usually means an event fires more than once per session. Worked example on the illustrative store funnel:
            </p>
            <Table
              head={["Step", "Sessions", "Step rate", "Drop-off", "Lost"]}
              rows={FUNNEL.steps.map((s, i) => [
                <span key="s" className={i === FUNNEL.biggestLeak ? "font-medium text-signal" : undefined}>
                  {s.from} → {s.to}
                </span>,
                <span key="n" className="font-mono text-xs">
                  {n(s.fromCount ?? 0)} → {n(s.toCount ?? 0)}
                </span>,
                <span key="r" className="font-mono">
                  {fmtRate(s.rate)}
                </span>,
                <span key="d" className="font-mono">
                  {fmtRate(s.dropRate)}
                </span>,
                <span key="l" className="font-mono">
                  {n(s.lost ?? 0)}
                </span>,
              ])}
            />
            <p>
              Overall: {n(101)} of {n(1906)} sessions purchase ({fmtRate(FUNNEL.overall)}). Product → Cart loses the most sessions, so that is the step the
              recommendation engine picks.
            </p>
          </Section>

          <Section id="experiments" title="7. Experimentation">
            <p>
              A recommendation is generated from the observed funnel, not written by hand. For the store sample it reads: <em>investigate the Product view → Add
              to cart drop-off</em>, with the drop-off rate, the counts per 100 entrants as evidence, possible explanations (unclear shipping costs, thin product
              information, poor mobile layout), a suggested test (shipping information and reviews next to the add-to-cart button), and what to measure: product
              view → add to cart, with purchase conversion as a guardrail. One click turns it into an experiment with that hypothesis pre-filled.
            </p>
            <p>
              Results are read with a two-sided, two-proportion z-test, a 95% confidence interval on the difference, and a sample-size check at 80% power. A test
              is only called when both arms have at least 30 conversions, at least half the required sample, and p &lt; 0.05. Three illustrative results:
            </p>
            <Table
              head={["Test", "Control", "Variant", "Rel. lift", "95% CI (pts)", "p-value", "Sample", "Verdict"]}
              rows={TESTS.map((t) => [
                t.name,
                <span key="a" className="font-mono text-xs">
                  {n(t.a[1])}/{n(t.a[0])} · {pct(t.r.rateA)}
                </span>,
                <span key="b" className="font-mono text-xs">
                  {n(t.b[1])}/{n(t.b[0])} · {pct(t.r.rateB)}
                </span>,
                <span key="l" className="font-mono text-xs">
                  {t.r.lift >= 0 ? "+" : "−"}{Math.abs(t.r.lift * 100).toFixed(1)}%
                </span>,
                <span key="c" className="font-mono text-xs">
                  [{pts(t.r.ci[0])}, {pts(t.r.ci[1])}]
                </span>,
                <span key="p" className="font-mono text-xs">
                  {t.r.pValue.toFixed(3)}
                </span>,
                <span key="s" className="font-mono text-xs">
                  {Math.round(t.r.progress * 100)}%
                </span>,
                <span key="v" className="font-medium">
                  {VERDICT[t.r.verdict]}
                </span>,
              ])}
            />
            <p>
              The third test has a larger relative lift than the first but only 13% of the sample it needs, so it is <strong>not</strong> called a winner. The
              second has enough data and no significant difference, so it is inconclusive.
            </p>
          </Section>

          <Section id="limitations" title="8. Limitations">
            <p>What works, what is simulated, and what is still missing:</p>
            <h3 className="font-medium text-foreground">Works</h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>The tracker, collector, storage, inspector and QA rules run on real events, including events from any site that installs <code>sf.js</code>.</li>
              <li>Funnel, experiment and QA logic is covered by unit tests (zero sessions, missing stages, repeated events, each injected bug).</li>
              <li>The GA4 dashboard reads a real GA4 property through the Data API when credentials are configured.</li>
            </ul>
            <h3 className="font-medium text-foreground">Simulated</h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>The store is fictional. It has no real products, customers or orders, and this project claims no commercial results.</li>
              <li>Dashboards in demo mode use a synthetic dataset, labelled as such; the funnel and test numbers in this write-up are illustrative.</li>
              <li>Tracking bugs are injected on purpose so QA has something to catch.</li>
            </ul>
            <h3 className="font-medium text-foreground">Incomplete</h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>No GTM container or GA4 property is connected to the demo; the GTM setup is documented, not exported as a container file.</li>
              <li>Sign-up emails aren&apos;t verified, and there are no teams: each account is one person with its own sites.</li>
              <li>
                The collector&apos;s per-IP rate limit is kept in each server instance&apos;s memory, so it slows runaway loops rather than a
                determined attacker. (Sign-in limits are stored in the database.)
              </li>
              <li>Personal-data redaction is pattern-based and can miss data that doesn&apos;t look like an email, phone number or name.</li>
              <li>QA runs in the browser over recent events; there is no scheduled server-side audit or alerting.</li>
              <li>Funnel counts mean “reached this step in the session”, not strict order, and journeys across devices aren&apos;t joined.</li>
              <li>The churn model was trained outside this project; how well it predicts a given business&apos;s customers is unknown until checked on their data.</li>
            </ul>
          </Section>
        </article>
      </div>
    </>
  );
}
