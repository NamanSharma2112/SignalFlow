import type { ReactNode } from "react";
import { CodeBlock } from "@/components/site/code-block";
import { PageHero } from "@/components/site/page-hero";

const TOC = [
  { id: "quick-start", label: "Quick start" },
  { id: "tracker", label: "Install the tracker" },
  { id: "events", label: "Custom events" },
  { id: "privacy", label: "Privacy" },
  { id: "collect-api", label: "Collect API" },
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
              explorer can map them.
            </p>
          </Section>

          <Section id="privacy" title="Privacy">
            <p>
              The tracker honours <strong>Do Not Track</strong> and stores no personal data: visitors and sessions are random
              IDs. Let people opt out, or back in, from your own settings page:
            </p>
            <CodeBlock title="settings.js" code={`signalflow.optOut();  // stop sending, remembered in localStorage\nsignalflow.optIn();   // resume (unless Do Not Track is on)`} />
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
            <p>
              Read them back from <code>/api/events</code>, which returns the latest 100 and a summary. Add{" "}
              <code>?since=&lt;ms&gt;</code> for only newer events, or <code>?site=my-site</code> for one site.
            </p>
          </Section>

          <Section id="ga4" title="Connect Google Analytics 4">
            <p>
              SignalFlow reads your property through Google&apos;s <strong>Analytics Data API</strong> as a{" "}
              <strong>service account</strong>: a robot Google account that you give read-only access. It is free and takes
              about five minutes.
            </p>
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
                Set two environment variables, then redeploy. In Vercel, paste the whole key file as the value of{" "}
                <code>GA4_SERVICE_ACCOUNT_JSON</code>.
              </li>
            </Steps>
            <CodeBlock title=".env.local" code={`GA4_PROPERTY_ID=123456789\nGA4_SERVICE_ACCOUNT_JSON='{"type":"service_account","client_email":"…","private_key":"-----BEGIN PRIVATE KEY-----\\n…"}'`} />
            <p>
              Open <code>/analytics</code>: the badge changes from <strong>Sample data</strong> to your property ID. If Google
              refuses, the page shows its error. &ldquo;Insufficient permissions&rdquo; means step 3 is missing.
            </p>
            <p>
              Good to know: reports are cached for five minutes, and GA4 data can take a few hours to settle. On a public
              deployment, anyone with the link can see these numbers, so connect a property you are happy to show. Some Google
              Workspace organisations block service account keys; if key creation is greyed out, use a personal Google Cloud
              project.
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
          </Section>

          <Section id="deploy" title="Deploy on Vercel">
            <Steps>
              <li>Push the repository to GitHub.</li>
              <li>
                In Vercel, choose <strong>Add New → Project</strong> and import it. Next.js is detected; no build settings are
                needed.
              </li>
              <li>
                Add the environment variables above under <strong>Settings → Environment Variables</strong>, then redeploy.
              </li>
            </Steps>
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
