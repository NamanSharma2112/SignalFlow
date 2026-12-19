"use client";

import { Lock, LockOpen } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Page, PageHeader, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetReadAccess } from "@/lib/live/access-client";

/** Shown wherever a private endpoint answered 401. */
export function LockedNotice({ what }: { what: string }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-dashed bg-card p-4 text-sm">
      <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <p className="text-muted-foreground">
        {what} is private on this deployment.{" "}
        <Link href="/access" className="text-foreground underline underline-offset-2">
          Enter the access key
        </Link>{" "}
        to see it. The Measurement lab and demo workspace stay open.
      </p>
    </div>
  );
}

type Mode = "public" | "open-dev" | "key" | "unconfigured";

export function AccessView() {
  const [status, setStatus] = useState<{ mode: Mode; unlocked: boolean } | null>(null);
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () =>
    fetch("/api/access", { cache: "no-store" })
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setError("Couldn't reach /api/access"));
  useEffect(() => {
    refresh();
  }, []);

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/access", { method: "POST", body: JSON.stringify({ key }), headers: { "Content-Type": "application/json" } });
    const json = (await res.json()) as { ok: boolean; error?: string };
    setBusy(false);
    if (!json.ok) setError(json.error ?? "Couldn't unlock");
    else {
      setKey("");
      resetReadAccess();
      await refresh();
    }
  }
  async function lock() {
    await fetch("/api/access", { method: "DELETE" });
    resetReadAccess();
    await refresh();
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Access"
        title="Private data"
        description="Tracked events, live dashboards and a connected GA4 property are private. Sending events and the demo workspace are open to everyone."
      />
      <Panel className="max-w-xl">
        {!status ? (
          <p className="text-sm text-muted-foreground">Checking…</p>
        ) : status.mode === "public" ? (
          <p className="text-sm">
            This deployment has <code className="font-mono">SIGNALFLOW_PUBLIC_READ=true</code>, so its data is public by choice.
          </p>
        ) : status.mode === "open-dev" ? (
          <p className="text-sm">Development mode: reads are open because no access key is set. Production deployments lock them.</p>
        ) : status.mode === "unconfigured" ? (
          <p className="text-sm">
            No access key is configured, so private data is locked for everyone. Set <code className="font-mono">SIGNALFLOW_ACCESS_KEY</code> (a long random
            string) in the hosting environment and redeploy.{" "}
            <Link href="/docs#access" className="underline underline-offset-2">
              How
            </Link>
          </p>
        ) : status.unlocked ? (
          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-2 text-sm">
              <LockOpen className="size-4" /> This browser can read private data for 30 days.
            </p>
            <Button variant="outline" size="sm" onClick={lock}>
              Lock again
            </Button>
          </div>
        ) : (
          <form onSubmit={unlock} className="space-y-3">
            <label htmlFor="access-key" className="text-sm font-medium">
              Access key
            </label>
            <Input id="access-key" type="password" autoComplete="current-password" value={key} onChange={(e) => setKey(e.target.value)} />
            {error && <p className="text-sm text-signal">{error}</p>}
            <Button type="submit" disabled={!key || busy}>
              <Lock data-icon="inline-start" /> {busy ? "Checking…" : "Unlock"}
            </Button>
            <p className="text-xs text-muted-foreground">The browser keeps a hash of the key in an httpOnly cookie, never the key itself.</p>
          </form>
        )}
      </Panel>
    </Page>
  );
}
