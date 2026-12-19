"use client";

/**
 * Asks `/api/access` once per page load whether this browser may read private
 * event data, so pollers can skip locked endpoints instead of logging 401s.
 * The /access page resets the cached answer after unlocking or locking.
 */
let pending: Promise<boolean> | null = null;

export function canReadEvents(): Promise<boolean> {
  pending ??= fetch("/api/access", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<{ unlocked?: boolean }>) : { unlocked: false }))
    .then((j) => !!j.unlocked)
    .catch(() => false);
  return pending;
}

/** Forget the cached answer, after unlocking or locking at /access. */
export function resetReadAccess() {
  pending = null;
}
