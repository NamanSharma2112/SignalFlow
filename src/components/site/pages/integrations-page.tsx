import { Activity, ArrowRight, BarChart3, Database, FileUp, Link2, ShieldAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/landing/reveal";
import { TrackerSnippet } from "@/components/landing/tracker-snippet";
import { PageHero } from "@/components/site/page-hero";
import { Button } from "@/components/ui/button";

interface Integration {
  icon: LucideIcon;
  name: string;
  kind: string;
  gives: string;
  how: string;
  href: string;
  cta: string;
}

const INTEGRATIONS: Integration[] = [
  {
    icon: BarChart3,
    name: "Google Analytics 4",
    kind: "Read your property",
    gives: "Users, sessions, views, key events, channels, top pages and your GA4 e-commerce funnel, for the last 7, 30 or 90 days.",
    how: "Give a Google Cloud service account Viewer access to your GA4 property, then set two environment variables: GA4_PROPERTY_ID and GA4_SERVICE_ACCOUNT_JSON.",
    href: "/docs#ga4",
    cta: "Connect GA4",
  },
  {
    icon: ShieldAlert,
    name: "Customer CSV → churn model",
    kind: "ChurnRate model",
    gives: "A churn probability for every customer, the signals behind each score, MRR at risk, and what-if changes, from ChurnRate's XGBoost model.",
    how: "Upload any customer export on the Churn page. Columns like “Monthly Revenue” or “Last Seen” are matched automatically.",
    href: "/churn",
    cta: "Predict churn",
  },
  {
    icon: Activity,
    name: "Website tracker",
    kind: "One script tag",
    gives: "Page views, SPA navigations, UTMs, referrers, devices and custom events, cookie-free and live within seconds.",
    how: "Paste one script tag before </head>. Call signalflow.track() for custom events.",
    href: "/docs#tracker",
    cta: "Install the tracker",
  },
  {
    icon: Database,
    name: "Turso",
    kind: "Event storage",
    gives: "Keeps every tracked event, so the live feed and counts survive restarts and work across serverless instances.",
    how: "Create a free Turso database and set its URL and token. The table is created for you.",
    href: "/docs#storage",
    cta: "Store events",
  },
  {
    icon: FileUp,
    name: "Social CSV import",
    kind: "Any platform",
    gives: "Followers, reach, engagement and profile visits by post, from Instagram, TikTok, LinkedIn, YouTube or X exports.",
    how: "Export your analytics as CSV and drop the file on the Social page.",
    href: "/social",
    cta: "Import a CSV",
  },
  {
    icon: Link2,
    name: "UTM links",
    kind: "Ads, email, social",
    gives: "Attribution from campaign to landing page to outcome, in the Campaigns module's flow chart.",
    how: "Build tagged links in the UTM builder; the tracker and GA4 both read them.",
    href: "/campaigns",
    cta: "Build a link",
  },
];

export function IntegrationsPage() {
  return (
    <>
      <PageHero eyebrow="Integrations" title={<>Bring your <em className="text-signal">real data</em>.</>}>
        SignalFlow starts on clearly labelled sample data. Connect any of these and the numbers become yours.
      </PageHero>

      <section className="relative pb-20">
        <div className="grid gap-4 md:grid-cols-2">
          {INTEGRATIONS.map((it, i) => (
            <Reveal key={it.name} delay={i * 0.04} className={i === 0 ? "md:col-span-2" : ""}>
              <article className="flex h-full flex-col rounded-xl border bg-card p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-lg border bg-background">
                    <it.icon className="size-5 text-signal" />
                  </span>
                  <div>
                    <h2 className="text-lg font-medium leading-tight">{it.name}</h2>
                    <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">{it.kind}</p>
                  </div>
                </div>
                <p className="mt-4 text-[15px] leading-relaxed">{it.gives}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{it.how}</p>
                <div className="mt-auto pt-5">
                  <Button asChild variant="outline" size="sm" className="bg-background">
                    <Link href={it.href}>
                      {it.cta} <ArrowRight data-icon="inline-end" />
                    </Link>
                  </Button>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="relative pb-24">
        <div className="grid items-center gap-10 md:grid-cols-2 [&>*]:min-w-0">
          <Reveal>
            <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">Website tracker</p>
            <h2 className="mt-4 font-heading text-5xl leading-[1] tracking-tight text-balance">One line, and your own events start landing.</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
              It sends a beacon that never slows the page, honours Do Not Track, and this site runs it too: open the tracker
              to see your own visit arrive.
            </p>
            <Button asChild variant="outline" className="mt-7 bg-card">
              <Link href="/tracker">
                See live events <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </Reveal>
          <Reveal delay={0.05}>
            <TrackerSnippet />
          </Reveal>
        </div>
      </section>
    </>
  );
}
