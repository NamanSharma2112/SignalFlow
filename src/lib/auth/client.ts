"use client";

/**
 * The signed-in user, fetched once from /api/auth/me and shared by every
 * component (useSyncExternalStore). Call refreshSession() after signing in or
 * out; components re-render with the new state.
 */
import { useEffect, useSyncExternalStore } from "react";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  hasPassword: boolean;
  google: boolean;
  createdAt: number;
}
export interface AuthConfig {
  accounts: boolean;
  google: boolean;
  email: boolean;
  encryption: boolean;
}
export type SessionState =
  | { status: "loading"; user: null; config: AuthConfig | null }
  | { status: "ready"; user: SessionUser | null; config: AuthConfig };

let state: SessionState = { status: "loading", user: null, config: null };
let pending: Promise<SessionState> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function refreshSession(): Promise<SessionState> {
  pending = fetch("/api/auth/me", { cache: "no-store" })
    .then((r) => r.json() as Promise<{ user: SessionUser | null; config: AuthConfig }>)
    .then((j) => (state = { status: "ready", user: j.user, config: j.config }))
    .catch(() => (state = { status: "ready", user: null, config: { accounts: false, google: false, email: false, encryption: false } }))
    .then((s) => {
      emit();
      return s;
    });
  return pending;
}

/** Resolves once the session is known; fetches it the first time. */
export function sessionReady(): Promise<SessionState> {
  return state.status === "ready" ? Promise.resolve(state) : (pending ??= refreshSession());
}

export function useSession(): SessionState {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    void sessionReady();
  }, []);
  return s;
}

export async function signOut() {
  await fetch("/api/auth/logout", { method: "POST" });
  await refreshSession();
}

/** POST/PATCH/PUT/DELETE JSON; throws the server's error message. */
export async function send<T = Record<string, unknown>>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!res.ok) throw new Error(json.message && json.error === "signed-out" ? json.message : (json.error ?? `Request failed (${res.status})`));
  return json;
}
