"use client";

/**
 * Fetches `/api/live` once per (site, template, range) however many components
 * ask, and refreshes it every minute while the tab is visible.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { LiveData } from "./aggregate";

export type LiveState =
  | { status: "loading"; data: LiveData | null }
  | { status: "ready"; data: LiveData }
  | { status: "error"; data: LiveData | null; error: string };

const REFRESH_MS = 60_000;
const entries = new Map<string, LiveState>();
const listeners = new Set<() => void>();
const inflight = new Set<string>();
const LOADING: LiveState = { status: "loading", data: null };

const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

function urlFor(site: string, template: string, days: number) {
  const q = new URLSearchParams({ site, template, days: String(days), tz: String(new Date().getTimezoneOffset()) });
  return `/api/live?${q}`;
}

async function load(key: string, url: string) {
  if (inflight.has(key)) return;
  inflight.add(key);
  const prev = entries.get(key)?.data ?? null;
  try {
    const res = await fetch(url, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message ?? json.error ?? `Live data failed (${res.status})`);
    entries.set(key, { status: "ready", data: json as LiveData });
  } catch (e) {
    entries.set(key, { status: "error", data: prev, error: e instanceof Error ? e.message : String(e) });
  } finally {
    inflight.delete(key);
    emit();
  }
}

/** Live data for a site, or `null` when the workspace is on sample data. */
export function useLiveData(site: string | null, template: string, days: number): LiveState | null {
  const key = site ? `${site}|${template}|${days}` : "";
  const state = useSyncExternalStore(
    subscribe,
    () => (key ? (entries.get(key) ?? LOADING) : null),
    () => (key ? LOADING : null),
  );

  useEffect(() => {
    if (!site) return;
    const url = urlFor(site, template, days);
    if (!entries.has(key)) void load(key, url);
    const id = window.setInterval(() => {
      if (!document.hidden) void load(key, url);
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [key, site, template, days]);

  return state;
}

/** Re-fetch now, e.g. after switching site or sending a test event. */
export function refreshLive() {
  for (const key of entries.keys()) {
    const [site, template, days] = key.split("|");
    void load(key, urlFor(site, template, Number(days)));
  }
}
