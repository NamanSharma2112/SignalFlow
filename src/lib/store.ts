"use client";

/**
 * Tiny persisted workspace store (localStorage + useSyncExternalStore).
 * Kept dependency-free on purpose; swap for Supabase-backed state later.
 */

import { useSyncExternalStore } from "react";
import type { RangeId, SocialPost } from "./data";
import type { Experiment } from "./experiments";
import { isTemplateId, type TemplateId } from "./templates";

/** Where the dashboards' numbers come from. */
export type DataSource = { kind: "sample" } | { kind: "live"; site: string };

export interface Workspace {
  name: string;
  template: TemplateId;
  range: RangeId;
  onboarded: boolean;
  experiments: Experiment[];
  importedPosts: (Omit<SocialPost, "date"> & { date: string })[];
  source: DataSource;
}

const KEY = "signalflow:workspace:v1";

const DEFAULTS: Workspace = {
  name: "My workspace",
  template: "ecommerce",
  range: "30d",
  onboarded: false,
  experiments: [],
  importedPosts: [],
  source: { kind: "sample" },
};

let state: Workspace = DEFAULTS;
let hydrated = false;
const listeners = new Set<() => void>();

function load() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Workspace>;
      state = {
        ...DEFAULTS,
        ...parsed,
        template: isTemplateId(parsed.template) ? parsed.template : DEFAULTS.template,
        source:
          parsed.source?.kind === "live" && typeof parsed.source.site === "string" && parsed.source.site
            ? { kind: "live", site: parsed.source.site }
            : DEFAULTS.source,
      };
    }
  } catch {
    // Corrupt storage: start fresh.
  }
}

function emit() {
  for (const l of listeners) l();
}

export function setWorkspace(patch: Partial<Workspace> | ((s: Workspace) => Partial<Workspace>)) {
  load();
  const next = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...next };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: keep in memory.
  }
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      hydrated = false;
      load();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  load();
  return state;
}

function getServerSnapshot() {
  return DEFAULTS;
}

export function useWorkspace() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const noopSubscribe = () => () => {};

/** True only after hydration, so date-relative sample data never mismatches SSR. */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
