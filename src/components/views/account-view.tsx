"use client";

import { Check, Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { SignInNotice } from "@/components/shell/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { refreshSession, send, type SessionUser, signOut, useSession } from "@/lib/auth/client";
import { setWorkspace, useWorkspace } from "@/lib/store";
import { TEMPLATE_LIST } from "@/lib/templates";

interface Site {
  id: string;
  name: string;
  domain: string;
  template: string;
  events: number;
  sessions: number;
  lastSeen: number;
}

export function AccountView() {
  const session = useSession();
  const params = useSearchParams();
  const error = params.get("error");

  if (session.status === "loading") return <Page><p className="text-sm text-muted-foreground">Loading your account…</p></Page>;
  if (!session.user)
    return (
      <Page>
        <PageHeader eyebrow="Account" title="Your account" />
        <SignInNotice what="Account settings" />
      </Page>
    );
  return (
    <Page className="max-w-4xl">
      <PageHeader eyebrow="Account" title="Account & sites" description="Your websites, their tracking IDs, your Google Analytics connection and your sign-in." />
      {error && (
        <p role="alert" className="rounded-lg border border-signal/30 bg-signal-soft/50 px-3 py-2 text-sm">
          {error}
        </p>
      )}
      <SitesSection />
      <Ga4Section choose={params.get("ga4") === "choose"} />
      <ProfileSection user={session.user} google={!!session.config?.google} />
      <DangerSection user={session.user} />
    </Page>
  );
}

/* ------------------------------ sites ------------------------------ */

function SitesSection() {
  const [sites, setSites] = useState<Site[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ws = useWorkspace();
  const router = useRouter();

  const load = useCallback(() => {
    fetch("/api/sites", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ sites?: Site[] }>)
      .then((j) => setSites(j.sites ?? []))
      .catch(() => setSites([]));
  }, []);
  useEffect(load, [load]);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await send("/api/sites", "POST", { name: f.get("name"), domain: f.get("domain"), template: f.get("template") });
      setAdding(false);
      load();
      toast.success("Site created. Add its script tag to your pages.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the site");
    }
    setBusy(false);
  }

  async function remove(site: Site) {
    if (!window.confirm(`Delete “${site.name}” and all ${site.events.toLocaleString("en")} of its events? This can't be undone.`)) return;
    try {
      await send(`/api/sites/${encodeURIComponent(site.id)}`, "DELETE");
      if (ws.source.kind === "live" && ws.source.site === site.id) setWorkspace({ source: { kind: "sample" } });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete the site");
    }
  }

  return (
    <Panel
      title="Sites"
      description="Each site has its own tracking ID. Events are only accepted for registered IDs, and only from the domain you set."
      action={
        !adding && (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus data-icon="inline-start" /> Add site
          </Button>
        )
      }
    >
      {adding && (
        <form onSubmit={create} className="mb-6 grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="site-name">Name</Label>
            <Input id="site-name" name="name" placeholder="My store" required maxLength={80} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="site-domain">Domain</Label>
            <Input id="site-domain" name="domain" placeholder="shop.example.com" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="site-template">Business type</Label>
            <Select name="template" defaultValue="ecommerce">
              <SelectTrigger id="site-template" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATE_LIST.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            With a domain set, only pages on it (and its subdomains) can send events. Leave it blank while testing.
          </p>
          {error && <p className="text-sm text-signal sm:col-span-3">{error}</p>}
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create site"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {sites === null ? (
        <p className="text-sm text-muted-foreground">Loading sites…</p>
      ) : sites.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sites yet. Add one to get its tracking script.</p>
      ) : (
        <ul className="divide-y">
          {sites.map((s) => (
            <li key={s.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-medium">{s.name}</p>
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{s.id}</code>
                <span className="text-xs text-muted-foreground">{s.domain || "any domain"}</span>
                <span className="text-xs text-muted-foreground">
                  · {s.events.toLocaleString("en")} events{s.lastSeen ? ` · last ${new Date(s.lastSeen).toLocaleString()}` : ""}
                </span>
                <div className="ml-auto flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setWorkspace({ source: { kind: "live", site: s.id }, template: TEMPLATE_LIST.some((t) => t.id === s.template) ? (s.template as never) : "ecommerce" });
                      router.push("/overview");
                    }}
                  >
                    Open dashboards
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Delete ${s.name}`} onClick={() => remove(s)}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <Snippet id={s.id} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Snippet({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const code = `<script src="${origin}/sf.js" data-site="${id}" defer></script>`;
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/40 py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 flex-1 truncate font-mono text-xs">{code}</code>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Copy script tag"
        onClick={() => {
          void navigator.clipboard.writeText(code);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}

/* ------------------------------- GA4 ------------------------------- */

interface Ga4Status {
  connected: boolean;
  method?: "oauth" | "service-account" | "deployment";
  accountEmail?: string;
  propertyId?: string;
  propertyName?: string;
  googleAvailable: boolean;
  encryption: boolean;
}

function Ga4Section({ choose }: { choose: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<Ga4Status | null>(null);
  const [props, setProps] = useState<{ id: string; name: string; account: string }[] | null>(null);
  const [propsError, setPropsError] = useState<string | null>(null);
  const [mode, setMode] = useState<"idle" | "key">("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetch("/api/ga4/connection", { cache: "no-store" })
      .then((r) => r.json() as Promise<Ga4Status>)
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);
  useEffect(load, [load]);

  const needsProperty = status?.connected && status.method === "oauth" && (!status.propertyId || choose);
  useEffect(() => {
    if (!needsProperty) return;
    let alive = true;
    fetch("/api/ga4/properties", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { properties?: { id: string; name: string; account: string }[]; error?: string };
        if (!alive) return;
        if (j.properties) setProps(j.properties);
        else setPropsError(j.error ?? "Couldn't list properties");
      })
      .catch(() => alive && setPropsError("Couldn't list properties"));
    return () => {
      alive = false;
    };
  }, [needsProperty]);

  async function choosePropertyId(id: string) {
    setBusy(true);
    setError(null);
    try {
      await send("/api/ga4/connection", "PUT", { propertyId: id });
      toast.success("Property connected. Open Google Analytics to see it.");
      setProps(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't choose that property");
    }
    setBusy(false);
  }

  async function saveKey(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await send("/api/ga4/connection", "POST", { serviceAccountJson: f.get("json"), propertyId: f.get("property") });
      setMode("idle");
      toast.success("Connected. Open Google Analytics to see your property.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't connect");
    }
    setBusy(false);
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Google Analytics? The stored credentials are deleted.")) return;
    await send("/api/ga4/connection", "DELETE");
    setProps(null);
    load();
  }

  return (
    <div id="ga4" className="scroll-mt-20">
      <Panel title="Google Analytics 4" description="Read-only access to one GA4 property, shown on the Google Analytics page. Only you can see it.">
        {!status ? (
          <p className="text-sm text-muted-foreground">Checking…</p>
        ) : status.connected && !needsProperty ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">{status.propertyName || `Property ${status.propertyId}`}</p>
              <p className="text-muted-foreground">
                {status.method === "oauth" ? `Google account ${status.accountEmail}` : status.method === "service-account" ? `Service account ${status.accountEmail}` : "Set by the deployment's environment variables"}
                {" · "}property {status.propertyId}
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/analytics">
                Open <ExternalLink data-icon="inline-end" />
              </Link>
            </Button>
            {status.method === "oauth" && (
              <Button size="sm" variant="outline" onClick={() => router.push("/account?ga4=choose#ga4")}>
                Change property
              </Button>
            )}
            {status.method !== "deployment" && (
              <Button size="sm" variant="ghost" onClick={disconnect}>
                Disconnect
              </Button>
            )}
          </div>
        ) : needsProperty ? (
          <div className="space-y-3">
            <p className="text-sm">Signed in to Google as {status.accountEmail}. Choose the property to show:</p>
            {propsError ? (
              <p className="text-sm text-signal">{propsError}. Check that the Google Analytics Admin API is enabled for this app.</p>
            ) : !props ? (
              <p className="text-sm text-muted-foreground">Loading your properties…</p>
            ) : props.length === 0 ? (
              <p className="text-sm text-muted-foreground">This Google account can&apos;t see any GA4 properties.</p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {props.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.account} · {p.id}
                      </p>
                    </div>
                    <Button size="sm" disabled={busy} onClick={() => choosePropertyId(p.id)}>
                      Use this
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {error && <p className="text-sm text-signal">{error}</p>}
            <Button size="sm" variant="ghost" onClick={disconnect}>
              Cancel and disconnect
            </Button>
          </div>
        ) : mode === "key" ? (
          <form onSubmit={saveKey} className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>In Google Cloud, enable the Google Analytics Data API and create a service account with a JSON key.</li>
              <li>In GA4, Admin → Property access management, add the service account&apos;s email as a Viewer.</li>
              <li>Paste the key and the property ID below. The key is checked, then stored encrypted.</li>
            </ol>
            <div className="space-y-1.5">
              <Label htmlFor="ga4-property">Property ID</Label>
              <Input id="ga4-property" name="property" inputMode="numeric" placeholder="412345678" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ga4-json">Service account JSON key</Label>
              <Textarea id="ga4-json" name="json" rows={6} className="font-mono text-xs" placeholder='{ "type": "service_account", ... }' required />
            </div>
            {error && <p className="text-sm text-signal">{error}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Checking access…" : "Connect"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMode("idle")}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            {!status.encryption && (
              <p className="text-sm text-signal">This deployment has no AUTH_SECRET, so it can&apos;t store Google credentials yet.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {status.googleAvailable && (
                <Button asChild disabled={!status.encryption}>
                  <a href="/api/auth/google?intent=ga4">Connect with Google</a>
                </Button>
              )}
              <Button variant={status.googleAvailable ? "outline" : "default"} disabled={!status.encryption} onClick={() => setMode("key")}>
                Use a service-account key
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {status.googleAvailable
                ? "Connect with Google asks for read-only Analytics access; revoke it any time at myaccount.google.com/permissions."
                : "Google sign-in isn't set up on this deployment, so connect with a service account you control."}
            </p>
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ----------------------------- profile ----------------------------- */

function ProfileSection({ user, google }: { user: SessionUser; google: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function saveName(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await send("/api/account", "PATCH", { name: new FormData(e.currentTarget).get("name") });
      await refreshSession();
      setMsg({ ok: true, text: "Name saved." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Couldn't save" });
    }
    setBusy(false);
  }

  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    try {
      await send("/api/account", "PATCH", { currentPassword: f.get("current"), newPassword: f.get("new") });
      await refreshSession();
      form.reset();
      setMsg({ ok: true, text: "Password changed. Other devices were signed out." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Couldn't change the password" });
    }
    setBusy(false);
  }

  return (
    <Panel title="Profile & sign-in" description={`Signed in as ${user.email}`}>
      <div className="grid gap-8 md:grid-cols-2">
        <form onSubmit={saveName} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">Name</Label>
            <Input id="profile-name" name="name" defaultValue={user.name} maxLength={80} />
          </div>
          <Button type="submit" size="sm" variant="outline" disabled={busy}>
            Save name
          </Button>
        </form>
        <form onSubmit={savePassword} className="space-y-3">
          {user.hasPassword && (
            <div className="space-y-1.5">
              <Label htmlFor="pw-current">Current password</Label>
              <Input id="pw-current" name="current" type="password" autoComplete="current-password" required />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="pw-new">{user.hasPassword ? "New password" : "Set a password"}</Label>
            <Input id="pw-new" name="new" type="password" autoComplete="new-password" minLength={10} required />
          </div>
          <Button type="submit" size="sm" variant="outline" disabled={busy}>
            {user.hasPassword ? "Change password" : "Set password"}
          </Button>
        </form>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t pt-4 text-sm">
        <span className="text-muted-foreground">Google sign-in: {user.google ? "linked" : "not linked"}</span>
        {google && !user.google && (
          <Button asChild size="sm" variant="outline">
            <a href="/api/auth/google?intent=login&next=/account">Link Google</a>
          </Button>
        )}
      </div>
      {msg && <p className={msg.ok ? "mt-4 text-sm" : "mt-4 text-sm text-signal"}>{msg.text}</p>}
    </Panel>
  );
}

/* ------------------------------ danger ----------------------------- */

function DangerSection({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Panel title="Sign out or delete" description="Deleting removes your account, your sites, all their events and your Google Analytics connection.">
      <div className="flex flex-wrap items-end gap-3">
        <Button
          variant="outline"
          onClick={async () => {
            await signOut();
            setWorkspace({ source: { kind: "sample" } });
            router.push("/");
          }}
        >
          Sign out
        </Button>
        <div className="ml-auto flex flex-wrap items-end gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm" className="text-xs text-muted-foreground">
              Type {user.email} to confirm
            </Label>
            <Input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-64" />
          </div>
          <Button
            variant="destructive"
            disabled={confirm.trim().toLowerCase() !== user.email}
            onClick={async () => {
              try {
                await send("/api/account", "DELETE", { confirm });
                await refreshSession();
                setWorkspace({ source: { kind: "sample" } });
                router.push("/");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Couldn't delete the account");
              }
            }}
          >
            Delete account
          </Button>
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-signal">{error}</p>}
    </Panel>
  );
}
