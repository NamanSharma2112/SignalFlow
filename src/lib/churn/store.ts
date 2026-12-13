"use client";

/**
 * The customer file loaded on the churn page, kept in localStorage so it
 * survives a reload. Raw rows are kept (not just scores) so the column mapping
 * can be changed later without uploading again.
 */
import { useSyncExternalStore } from "react";
import type { Mapping } from "./mapping";

export interface ChurnDataset {
  fileName: string;
  rows: Record<string, string>[];
  mapping: Mapping;
  /** Fixed reference date (the bundled sample); otherwise "today". */
  asOf: string | null;
  sample: boolean;
}

const KEY = "signalflow:churn:v1";
/** localStorage holds ~5 MB; past this the file stays for the session only. */
const MAX_STORED_CHARS = 3_000_000;

let state: ChurnDataset | null = null;
let hydrated = false;
const listeners = new Set<() => void>();

function load() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = JSON.parse(raw) as ChurnDataset;
  } catch {
    state = null;
  }
}

/** Returns false when the file was too large to keep after a reload. */
export function setChurnDataset(next: ChurnDataset | null): boolean {
  load();
  state = next;
  let persisted = true;
  try {
    if (!next) window.localStorage.removeItem(KEY);
    else {
      const json = JSON.stringify(next);
      if (json.length > MAX_STORED_CHARS) {
        window.localStorage.removeItem(KEY);
        persisted = false;
      } else window.localStorage.setItem(KEY, json);
    }
  } catch {
    persisted = false;
  }
  for (const l of listeners) l();
  return persisted;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useChurnDataset(): ChurnDataset | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => null,
  );
}
