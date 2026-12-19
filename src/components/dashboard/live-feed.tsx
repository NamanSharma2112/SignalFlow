"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { sampleEvent, type FeedEvent } from "@/lib/data";
import { sessionReady } from "@/lib/auth/client";
import { timeAgo } from "@/lib/format";
import type { TemplateDef } from "@/lib/templates";
import { cn } from "@/lib/utils";

interface ApiEvent {
  id: string;
  name: string;
  path: string;
  utm: Record<string, string>;
  referrer: string;
  country: string;
  screen: string;
  ts: number;
  receivedAt: number;
}

function toFeed(e: ApiEvent): FeedEvent {
  let channel = e.utm.source ?? "";
  if (!channel && e.referrer) {
    try {
      channel = new URL(e.referrer).hostname.replace(/^www\./, "");
    } catch {
      channel = "Referral";
    }
  }
  return {
    id: e.id,
    name: e.name,
    path: e.path,
    channel: channel || "Direct",
    country: e.country || "—",
    device: e.screen || "—",
    ts: e.receivedAt,
    live: true,
  };
}

/**
 * Real tracker events (polled) interleaved with simulated sample traffic.
 * Real events carry a "Live" tag so sample and real data are never confused.
 */
export function LiveFeed({
  t,
  max = 7,
  sample = true,
  site,
  className,
}: {
  t: TemplateDef;
  max?: number;
  sample?: boolean;
  /** Only this site's events (live mode). */
  site?: string;
  className?: string;
}) {
  // Parents key this component by template, so initial state is the reset.
  const [start] = useState(() => Date.now());
  const seq = useRef(Math.floor(start / 1000));
  const since = useRef(0);
  const [now, setNow] = useState(start);
  const [events, setEvents] = useState<FeedEvent[]>(() =>
    sample ? Array.from({ length: max }, (_, i) => sampleEvent(t, Math.floor(start / 1000) - i, start - i * 9000 - 2000)) : [],
  );

  // Sample stream: one event every ~2.5s while the tab is visible.
  useEffect(() => {
    if (!sample) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      seq.current += 1;
      const e = sampleEvent(t, seq.current, Date.now());
      setEvents((prev) => [e, ...prev].slice(0, max));
    }, 2600);
    return () => window.clearInterval(id);
  }, [t, max, sample]);

  // Real events from the tracker.
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const q = new URLSearchParams({ since: String(since.current), ...(site ? { site } : {}) });
        const res = await fetch(`/api/events?${q}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { events: ApiEvent[]; now: number };
        if (!alive) return;
        since.current = json.now;
        if (json.events.length) {
          const fresh = json.events.slice(0, max).map(toFeed);
          setEvents((prev) => [...fresh, ...prev].slice(0, max));
        }
      } catch {
        // Offline: keep the sample stream going.
      }
    };
    let id: number | undefined;
    // Locked deployments: keep the sample stream, don't poll a 401.
    sessionReady().then(({ user }) => !!user).then((ok) => {
      if (!ok || !alive) return;
      poll();
      id = window.setInterval(poll, 3000);
    });
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [max, site]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <ol className={cn("relative space-y-1", className)} aria-live="polite" aria-relevant="additions">
      {/* popLayout: new rows enter while existing ones glide down; the oldest exits without blocking. */}
      <AnimatePresence initial={false} mode="popLayout">
        {events.map((e) => (
          <motion.li
            key={e.id}
            layout
            initial={{ opacity: 0, y: -8, filter: "blur(2px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: "spring", duration: 0.35, bounce: 0 }}
            className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent/60"
          >
            <span
              className={cn(
                "relative flex size-2 shrink-0 rounded-full",
                e.live ? "bg-chart-positive" : "bg-chart-6/60",
              )}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px]">
                <span className="font-mono text-[12px]">{e.name}</span>
                <span className="text-muted-foreground"> on </span>
                <span className="text-muted-foreground">{e.path}</span>
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {e.channel} · {e.device} · {e.country}
              </p>
            </div>
            {e.live && (
              <span className="rounded bg-chart-positive/15 px-1.5 py-0.5 font-mono text-[10px] text-[color-mix(in_oklch,var(--chart-positive),var(--foreground)_30%)]">
                LIVE
              </span>
            )}
            <time className="w-8 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular">
              {now ? timeAgo(e.ts, now) : ""}
            </time>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}
