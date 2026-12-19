# SignalFlow — Growth Intelligence Studio

**Understand your audience. Find growth opportunities. Run better experiments.**

SignalFlow connects three disciplines in one workspace:

1. **Growth marketing**: acquisition, conversion, retention.
2. **Product analytics**: what people actually do, step by step.
3. **Design engineering**: an interactive, editorial interface for analysing and improving performance.

![Overview](docs/screenshots/overview.png)

## Modules

| Module | Answers | Highlights |
| --- | --- | --- |
| **Growth overview** | How is my business growing? | KPI cards with sparklines and period deltas, current vs. previous trend, channel ring, live activity, 26-week calendar heatmap |
| **Funnel explorer** | Where do people drop off? | Three funnel templates, clickable stages, drop-off by channel and device, step conversion over time, "test a fix" in one click |
| **Social intelligence** | Which content grows my audience? | Follower growth by platform, engagement vs. profile-visit rate by format, top content, **CSV import** |
| **Campaigns** | Which channels bring results, not just clicks? | Clicks-vs-results bars, attribution Sankey (channel → landing page → outcome), UTM link builder |
| **Experiment studio** | What should we test next? | Hypothesis-first experiments, two-proportion z-test, 95% CI, sample-size guard ("needs more data" vs. "inconclusive" vs. "significant"), learnings log |
| **Recommendations** | What should I do next? | Transparent rule-based insights with evidence; each can become an experiment |
| **Churn prediction** | Who is about to leave, and why? | Upload any customer CSV (columns matched automatically). Every account is scored by ChurnRate's XGBoost model, with SHAP reasons per customer, MRR at risk, what-if sliders and a scored CSV export |
| **Google Analytics** | What does GA4 say? | Your GA4 property via the Data API: users, sessions, key events, channels, top pages, a funnel from recommended events, current vs. previous period |
| **Website tracker** | Is real data flowing? | 2 KB cookie-free SDK, install snippet, live events chart, collector status |

Onboarding (`/start`) asks what you're growing: **Business**, **Website / E-commerce** or **Creator**. All three share one analytics engine but get different KPIs, vocabulary and funnels. See [docs/funnel-maps.md](docs/funnel-maps.md).

## Public site

The marketing site has its own navbar (with a mobile menu and ⌘K search) and five pages: `/` home, `/product`, `/learn` (how funnels leak), `/integrations` and `/docs`. ⌘K / Ctrl K opens the command menu on every page, site and dashboard alike.

`/` is the home page. Its centrepiece is **Fig 1, the leak bench**: an interactive isometric machine that explains funnel drop rates. Marbles roll down four gated trays. At each gate, the share that drops falls into a measuring column, and the share that continues rolls on to the jar. The column heights come from the same funnel model as the app, so they always add up to 100 visitors. Hover a gate or use ← → to read its drop rate and visitors lost. The hero composer builds itself on load: dotted frames and size labels appear first, then the content sharpens into place.

## Real data vs. sample data

- Dashboards start on **deterministic, clearly labelled sample data** (seeded, so numbers are stable between visits).
- The **tracker** (`public/sf.js`) sends real events to `/api/collect`. They appear tagged **LIVE** in the activity feeds and on `/tracker`. SignalFlow tracks itself, so browsing the app produces real events.
- **Social CSV imports** are tagged **Imported**.

```html
<script src="https://YOUR-SIGNALFLOW/sf.js" data-site="my-site" defer></script>
<script>
  signalflow.track("lead_submitted", { plan: "pro" });
</script>
<button data-sf-event="added_to_cart" data-sf-prop-sku="A12">Add to cart</button>
```

The tracker captures pageviews (including SPA navigations), UTM parameters, referrer and device class. It respects Do Not Track and has an opt-out (`signalflow.optOut()`).

## Stack

- **Next.js 16** (App Router, Cache Components), **TypeScript**, **Tailwind v4**, **shadcn/ui** (Radix)
- **Bklit UI** charts via the shadcn registry (`@bklit/*`): area, bar, funnel, Sankey, ring, sparkline, heatmap, live line
- **Motion** for React, guided by the animations.dev skills. See [docs/motion-brief.md](docs/motion-brief.md)
- **Turso (libSQL)**, optional: event storage for the tracker
- Deploy target: **Vercel** (the collector reads `x-vercel-ip-country`)

## Run it

```bash
npm install
```

```bash
npm run dev
```

**Churn prediction** runs ChurnRate's model inside the app: `src/lib/churn/model.json` holds the 200 trees trained by ChurnRate's own `ml-service` code, and scoring matches its Python service to within 0.0001. No Python server is needed. A score takes ~0.01 ms a customer (20,000 rows in under half a second); the per-customer reasons take ~1 ms and are computed only for the riskiest accounts and the ones you open.

**Accounts.** People sign up with email and password (or Google, with `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`), add their sites in `/account` to get a tracking ID, and see only their own sites, events, dashboards and GA4 property. Set `AUTH_SECRET` (32+ random characters) in production. Details: `/docs#access`.

To connect **Google Analytics 4**, each user opens Account → Google Analytics 4 and either connects with Google or pastes a service-account key with Viewer access to their property (`/docs#ga4`). Until then `/analytics` shows labelled sample data.

To persist events, create a free [Turso](https://turso.tech) database and copy `.env.example` to `.env.local` with `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (a `file:local.db` URL works with no token). The `events` table is created on first use. Without them, events stay in an in-memory buffer, which on serverless hosting is per-instance, so set them for any deployment. `/api/health` confirms the database is reachable and that writes persist across instances.

Events older than `EVENT_RETENTION_DAYS` (default 180) are deleted. See `/docs#privacy`.

Run the unit tests (funnel maths, experiment statistics, tracking QA rules, auth security):

```bash
npm test
```

## Project layout

```
src/app/(app)/*            module routes (overview, lab, funnels, social, campaigns, experiments, insights, tracker, account)
src/app/api/collect        event collector (CORS, validation, Turso insert)
src/app/api/auth/*         sign-up, sign-in, sign-out, password reset, Google OAuth
src/app/api/account        profile, password change, account deletion
src/app/api/sites          the user's sites (tracking IDs, allowed domain)
src/app/api/events         recent events + summary for the user's sites
src/app/api/health         storage, persistence and sign-in status
src/app/api/ga4            the user's GA4 reports and connection (OAuth or service account)
src/lib/auth               password hashing, sessions, encryption, account store
src/app/api/churn          Churn scoring: ChurnRate's XGBoost trees + exact TreeSHAP, in Node
src/lib/churn              Model export (model.json), feature building, CSV column matching
src/app/(site)/*           public site: home, product, learn, integrations, docs
src/components/site        site navbar, footer, pages
src/components/views       one view per module
src/components/landing     landing page sections, blueprint composer
src/components/figures     the leak-bench figure (model → view → geometry → live)
src/components/iso         isometric drawing kit from the Anatomy skill (MIT, vendored)
src/components/charts      Bklit UI chart source (vendored by the shadcn CLI)
src/lib/templates.ts       business-type templates: KPIs, funnels, channels
src/lib/data.ts            seeded sample-data engine
src/lib/stats.ts           experiment statistics
src/lib/insights.ts        rule-based recommendations
src/lib/ga4-ecommerce.ts   GA4 ecommerce events, dataLayer pushes, GTM setup
src/lib/tracking-qa.ts     tracking QA rules, audit, resolve → retest
src/lib/funnel-math.ts     step rates, drop-off, leaks
tests/                     node:test unit tests
public/sf.js               tracker SDK
```

## Roadmap

- [x] Week 1: growth fundamentals, funnel maps for three user types
- [x] Week 2: dashboard, onboarding, website tracker
- [x] Week 3: funnel analytics, campaign tracking, social CSV imports
- [x] Week 4 (in part): experiments and recommendations. Still to do: two documented growth experiments and the case study
- [ ] Read dashboards from stored events when real data exists
- [ ] Auth and multi-workspace
- [ ] Drag-and-drop dashboard widgets, custom date-range picker
- [ ] Social platform APIs; AI explanations on top of the rule engine
