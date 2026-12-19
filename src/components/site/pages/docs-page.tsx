import type { ReactNode } from "react";
import { CodeBlock } from "@/components/site/code-block";
import { PageHero } from "@/components/site/page-hero";

const TOC = [
  { id: "quick-start", label: "Quick start" },
  { id: "tracker", label: "Install the tracker" },
  { id: "events", label: "Custom events" },
  { id: "ecommerce", label: "GA4 ecommerce & GTM" },
  { id: "privacy", label: "Privacy" },
  { id: "collect-api", label: "Collect API" },
  { id: "access", label: "Accounts & security" },
  { id: "ga4", label: "Connect Google Analytics 4" },
  { id: "storage", label: "Store events in Turso" },
  { id: "deploy", label: "Deploy on Vercel" },
  { id: "shortcuts", label: "Keyboard shortcuts" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-dashed border-foreground/15 py-10 first:border-0 first:pt-0">
      <h2 className="font-heading text-3xl tracking-tight">
        <a href={`#${id}`} className="hover:text-signal">
          {title}
        </a>
      </h2>
      <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-foreground [&_strong]:font-medium [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-5 marker:font-mono marker:text-xs marker:text-signal">{children}</ol>;
}

export function DocsPage() {
  return (
    <>
      <PageHero eyebrow="Docs" title="Set it up in minutes.">
        Everything you need to send real events, connect Google Analytics 4 and deploy your own copy.
      </PageHero>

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
        </nav>

        <article className="min-w-0 max-w-3xl">
          <Section id="quick-start" title="Quick start">
            <p>
              SignalFlow runs on clearly labelled <strong>sample data</strong> until you connect something. The fastest way to
              see your own numbers:
            </p>
            <Steps>
              <li>Add the tracker to your site (one script tag, below).</li>
              <li>
                Open <code>/tracker</code> and click <strong>Send test event</strong>: it lands in the live feed within seconds.
              </li>
              <li>
                Connect GA4 to fill <code>/analytics</code> with your property&apos;s history.
              </li>
            </Steps>
          </Section>

          <Section id="tracker" title="Install the tracker">
            <p>
              Paste this before <code>{"</head>"}</code> on every page. <code>data-site</code> names the site, so one SignalFlow
              can track several. Replace the host with your own deployment.
            </p>
            <CodeBlock title="index.html" code={`<script src="https://YOUR-SIGNALFLOW.vercel.app/sf.js" data-site="my-site" defer></script>`} />
            <p>
              It records page views (single-page app navigations included), the referrer, UTM parameters and device class. It
              is about 2 KB, sets no cookies and sends with <code>navigator.sendBeacon</code>, so it never slows the page.
            </p>
          </Section>

          <Section id="events" title="Custom events">
            <p>Call <code>signalflow.track</code> with an event name and optional properties:</p>
            <CodeBlock title="app.js" code={`signalflow.track("added_to_cart", { sku: "LN-204", price: 89 });`} />
            <p>
              Or declare them in HTML, with no JavaScript: a click on the element sends the event, and every{" "}
              <code>data-sf-prop-*</code> attribute becomes a property.
            </p>
            <CodeBlock title="index.html" code={`<button data-sf-event="added_to_cart" data-sf-prop-sku="LN-204">Add to cart</button>`} />
            <p>
              Name events after your funnel stages (the Tracker page lists the ones for your template), and the funnel
              explorer can map them. For a store, prefer GA4&apos;s recommended names (<code>view_item</code>,{" "}
              <code>add_to_cart</code>, <code>begin_checkout</code>, <code>purchase</code>): they count toward the same funnel stages
              as the older custom names, and GA4 understands them too.
            </p>
          </Section>

          <Section id="ecommerce" title="GA4 ecommerce & GTM">
            <p>
              The <strong>Measurement lab</strong> (<code>/lab</code>) runs a demo store that sends GA4&apos;s six checkout events
              (<code>view_item</code> → <code>add_to_cart</code> → <code>begin_checkout</code> → <code>add_shipping_info</code> →{" "}
              <code>add_payment_info</code> → <code>purchase</code>) through a GTM-compatible <code>window.dataLayer</code>, and
              checks every event against the tracking plan. To send the same events to SignalFlow from your own store, put the
              ecommerce object in the payload:
            </p>
            <CodeBlock
              title="checkout.js"
              code={`// GTM / GA4
window.dataLayer = window.dataLayer || [];
window.dataLayer.push({ ecommerce: null });
window.dataLayer.push({ event: "purchase", ecommerce });

// SignalFlow (same object)
signalflow.track("purchase", {}, ecommerce); // or POST it as "ecommerce" to /api/collect`}
            />
            <p>
              Already pushing to the dataLayer for GTM? Add <code>data-datalayer</code> to the script tag instead, and every push
              with both <code>event</code> and <code>ecommerce</code> is mirrored to SignalFlow with no other code:
            </p>
            <CodeBlock title="index.html" code={`<script src="https://YOUR-SIGNALFLOW.vercel.app/sf.js" data-site="my-store" data-datalayer defer></script>`} />
            <p>
              The lab&apos;s <strong>GTM setup</strong> tab lists the Data Layer Variables, the Custom Event trigger and the GA4
              Event tag to create, and a preview checklist. The{" "}
              <a href="/case-study/ecommerce-measurement" className="underline underline-offset-2">
                case study
              </a>{" "}
              walks through the whole pipeline.
            </p>
          </Section>

          <Section id="privacy" title="Privacy">
            <p>The tracker sets no cookies and is built to collect no personal data. What it keeps, and where:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Visitor ID</strong>: a random string in the visitor&apos;s <code>localStorage</code> (<code>sf_vid</code>), so
                returning visits can be counted. Clearing site data resets it.
              </li>
              <li>
                <strong>Session ID</strong>: a random string in <code>sessionStorage</code> (<code>sf_sid</code>); a session ends after
                30 minutes without events or when the tab closes. UTM tags and the referrer are kept with it for the session.
              </li>
              <li>
                <strong>Do Not Track</strong>: when the browser sends it, the tracker sends nothing at all.
              </li>
              <li>
                <strong>At the collector</strong>: properties whose name looks personal (email, phone, name, address, password, card…)
                or whose value contains an email address are dropped before storage, and their names recorded as redacted. Query
                strings are removed from page paths. The IP address is used only for rate limiting, in memory, and is never stored;
                on Vercel, only the visitor&apos;s country code is kept.
              </li>
              <li>
                <strong>Retention</strong>: events older than 180 days are deleted automatically. Set{" "}
                <code>EVENT_RETENTION_DAYS</code> to change it.
              </li>
            </ul>
            <p>Redaction is pattern-based, so don&apos;t send personal data on purpose. Let people opt out, or back in, from your own settings page:</p>
            <CodeBlock title="settings.js" code={`signalflow.optOut();  // stop sending, remembered in localStorage\nsignalflow.optIn();   // resume (unless Do Not Track is on)`} />
            <p>
              <strong>Account data.</strong> For each account SignalFlow stores the email, an optional name, a salted password
              hash (or the Google account ID), session-token hashes and, if connected, encrypted Google credentials. Deleting the
              account in <code>/account</code> removes all of it, plus its sites and their events.
            </p>
          </Section>

          <Section id="collect-api" title="Collect API">
            <p>
              The tracker posts JSON to <code>/api/collect</code>. You can send events from a server or an app the same way.
              Only <code>name</code> is required; it may use letters, digits and <code>_ . : -</code>.
            </p>
            <CodeBlock
              title="POST /api/collect"
              code={`curl -X POST https://YOUR-SIGNALFLOW.vercel.app/api/collect \\
  -H "Content-Type: text/plain" \\
  -d '{"site":"my-site","name":"order_completed","visitor":"v_123","session":"s_456","props":{"total":129}}'`}
            />
            <p>The collector answers:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <code>202</code> stored · <code>400</code> not JSON · <code>413</code> over 16 KB · <code>422</code> not a valid event
              </li>
              <li>
                <code>429</code> more than 120 events a minute from one IP (with <code>Retry-After: 60</code>). The limit is counted
                per server instance, so it stops runaway loops rather than a determined attacker.
              </li>
            </ul>
            <p>
              Read them back from <code>/api/events</code>, which returns the latest 100 and a summary. Add{" "}
              <code>?since=&lt;ms&gt;</code> for only newer events, or <code>?site=&lt;site ID&gt;</code> for one of your sites.
              Reading needs a signed-in session and only ever returns your own sites (below).
            </p>
          </Section>

          <Section id="access" title="Accounts & security">
            <p>
              Each person signs up with an email and password (or Google, when the deployment has a Google OAuth client). Everything
              they collect belongs to their account: sites, events, live dashboards and their own GA4 connection. The demo
              workspace, the Measurement lab (each browser sees only its own lab events) and <code>/api/health</code> stay open.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Sites.</strong> Add a site in <code>/account</code> to get its tracking ID (<code>sf_…</code>). The
                collector only accepts registered IDs, and a site with a domain only accepts events from pages on that domain
                and its subdomains.
              </li>
              <li>
                <strong>Isolation.</strong> Every read is scoped to the signed-in user&apos;s sites; asking for someone
                else&apos;s site answers &ldquo;No such site&rdquo;.
              </li>
              <li>
                <strong>Passwords.</strong> At least 10 characters, stored as salted scrypt hashes. Sign-in is limited to 10
                attempts per account and 30 per network every 15 minutes, counted in the database so the limit holds across
                server instances.
              </li>
              <li>
                <strong>Sessions.</strong> A random 256-bit token in an httpOnly, Secure, SameSite=Lax cookie for 30 days; the
                database stores only its SHA-256 hash. Changing or resetting a password signs out other devices.
              </li>
              <li>
                <strong>Cross-site requests.</strong> Every write checks that the request came from this site.
              </li>
              <li>
                <strong>Stored Google credentials</strong> (GA4 refresh tokens, service-account keys) are encrypted with
                AES-256-GCM using <code>AUTH_SECRET</code>, and read-only.
              </li>
              <li>
                <strong>Deletion.</strong> Deleting a site deletes its events; deleting an account deletes its sites, events and
                GA4 connection.
              </li>
            </ul>
            <p>
              Optional: set <code>RESEND_API_KEY</code> and <code>EMAIL_FROM</code> to send password-reset emails, and{" "}
              <code>GOOGLE_CLIENT_ID</code> / <code>GOOGLE_CLIENT_SECRET</code> for &ldquo;Continue with Google&rdquo; and
              one-click GA4 connection. The Google client&apos;s authorised redirect URI is{" "}
              <code>https://&lt;your-domain&gt;/api/auth/google/callback</code>; enable the Analytics Data API and Analytics Admin
              API in its Google Cloud project.
            </p>
          </Section>

          <Section id="ga4" title="Connect Google Analytics 4">
            <p>
              Each user connects their own property from <strong>Account → Google Analytics 4</strong>. Access is read-only
              and only that user sees the data. There are two ways:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Connect with Google</strong> (when the deployment has a Google OAuth client): approve read-only
                Analytics access, then pick a property from the list.
              </li>
              <li>
                <strong>Service-account key</strong>: works on any deployment, takes about five minutes.
              </li>
            </ul>
            <Steps>
              <li>
                In the <strong>Google Cloud console</strong>, create or pick a project. Under APIs &amp; Services → Library,
                enable the <strong>Google Analytics Data API</strong>.
              </li>
              <li>
                Under IAM &amp; Admin → <strong>Service accounts</strong>, create one (it needs no roles). Open it, go to{" "}
                <strong>Keys → Add key → Create new key → JSON</strong>. A key file downloads.
              </li>
              <li>
                Copy the service account&apos;s email (it ends in <code>.iam.gserviceaccount.com</code>). In{" "}
                <strong>GA4 → Admin → Property access management</strong>, add it as a user with the <strong>Viewer</strong>{" "}
                role.
              </li>
              <li>
                In <strong>GA4 → Admin → Property details</strong>, copy the <strong>Property ID</strong> (a number, not the{" "}
                <code>G-</code> measurement ID).
              </li>
              <li>
                In SignalFlow, open <strong>Account → Use a service-account key</strong>, paste the property ID and the whole key
                file, and press Connect. SignalFlow checks it can read the property, then stores the key encrypted.
              </li>
            </Steps>
            <p>
              The deployment owner can instead set <code>GA4_PROPERTY_ID</code> and <code>GA4_SERVICE_ACCOUNT_JSON</code> as
              environment variables; they apply only to the account whose email is <code>SIGNALFLOW_OWNER_EMAIL</code>.
            </p>
            <CodeBlock title=".env.local" code={`GA4_PROPERTY_ID=123456789\nGA4_SERVICE_ACCOUNT_JSON='{"type":"service_account","client_email":"…","private_key":"-----BEGIN PRIVATE KEY-----\\n…"}'`} />
            <p>
              Open <code>/analytics</code>: the badge changes from <strong>Sample data</strong> to your property ID. If Google
              refuses, the page shows its error. &ldquo;Insufficient permissions&rdquo; means step 3 is missing.
            </p>
            <p>
              Good to know: reports are cached for five minutes, and GA4 data can take a few hours to settle. A connected
              property is private: <code>/analytics</code> shows it only to the account that connected it (see{" "}
              <a href="#access" className="underline underline-offset-2">Accounts &amp; security</a>), and sample data to everyone
              else. Some Google Workspace organisations block service account keys; if key creation is greyed out, use a personal
              Google Cloud project.
            </p>
          </Section>

          <Section id="storage" title="Store events in Turso">
            <p>
              Without a database, events live in server memory. That is fine locally, but on Vercel each server instance has
              its own memory, so the live feed would miss events. A free <strong>Turso</strong> database fixes that; the{" "}
              <code>events</code> table is created on first use.
            </p>
            <CodeBlock title="terminal" code={`turso db create signalflow\nturso db show signalflow --url\nturso db tokens create signalflow`} />
            <CodeBlock title=".env.local" code={`TURSO_DATABASE_URL=libsql://signalflow-you.turso.io\nTURSO_AUTH_TOKEN=…`} />
            <p>
              For local development, <code>TURSO_DATABASE_URL=file:local.db</code> works with no token.
            </p>
            <p>
              <strong>Check it works.</strong> <code>/api/health</code> (and the <strong>Storage and accounts</strong> panel on{" "}
              <code>/tracker</code>) reports whether the database is connected, its latency and the retention period. Each check
              writes a heartbeat and reads back the previous one, with the ID of the server instance that wrote it:
            </p>
            <Steps>
              <li>
                Open <code>/api/health</code> and note <code>instance</code>.
              </li>
              <li>Redeploy (or wait for a new serverless instance), then open it again.</li>
              <li>
                <code>previous.instance</code> should now be the first instance&apos;s ID. Data written by one instance is visible to
                another, so events survive redeploys. With memory storage there is no heartbeat, and the panel says so.
              </li>
            </Steps>
          </Section>

          <Section id="deploy" title="Deploy on Vercel">
            <Steps>
              <li>Push the repository to GitHub.</li>
              <li>
                In Vercel, choose <strong>Add New → Project</strong> and import it. Next.js is detected; no build settings are
                needed.
              </li>
              <li>
                Add the environment variables under <strong>Settings → Environment Variables</strong>, then redeploy.
              </li>
            </Steps>
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="px-4 py-2.5 font-normal">Variable</th>
                    <th className="px-4 py-2.5 font-normal">Needed for</th>
                  </tr>
                </thead>
                <tbody className="text-foreground [&_td]:px-4 [&_td]:py-2 [&_tr]:border-b [&_tr]:border-dashed [&_tr:last-child]:border-0">
                  <tr><td><code>TURSO_DATABASE_URL</code>, <code>TURSO_AUTH_TOKEN</code></td><td>Persistent event storage (required on Vercel)</td></tr>
                  <tr><td><code>AUTH_SECRET</code></td><td>Encrypting stored Google credentials (required; 32+ random characters)</td></tr>
                  <tr><td><code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code></td><td>Optional; Google sign-in and one-click GA4 connection</td></tr>
                  <tr><td><code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code></td><td>Optional; password-reset emails</td></tr>
                  <tr><td><code>SIGNALFLOW_OWNER_EMAIL</code></td><td>Optional; the owner&apos;s account, which may use the env GA4 property and claim legacy site IDs</td></tr>
                  <tr><td><code>GA4_PROPERTY_ID</code>, <code>GA4_SERVICE_ACCOUNT_JSON</code></td><td>Optional; a GA4 property for the owner&apos;s account</td></tr>
                  <tr><td><code>EVENT_RETENTION_DAYS</code></td><td>Optional; default 180</td></tr>
                  <tr><td><code>NEXT_PUBLIC_SITE_URL</code></td><td>Optional; your custom domain, for social previews and the sitemap (Vercel fills in its own domain)</td></tr>
                </tbody>
              </table>
            </div>
            <p>The free Hobby plan is enough for a portfolio. Every push redeploys automatically.</p>
          </Section>

          <Section id="shortcuts" title="Keyboard shortcuts">
            <ul className="space-y-1.5">
              <li>
                <code>⌘K</code> / <code>Ctrl K</code>: command menu, on every page
              </li>
              <li>
                <code>g</code> then a letter: jump to a dashboard module (<code>o</code> overview, <code>f</code> funnels,{" "}
                <code>a</code> analytics, <code>t</code> tracker…)
              </li>
              <li>
                <code>⌘B</code>: collapse the dashboard sidebar
              </li>
            </ul>
          </Section>
        </article>
      </div>
    </>
  );
}
