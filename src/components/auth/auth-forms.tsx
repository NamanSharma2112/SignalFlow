"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, type ReactNode, useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { refreshSession, send, useSession } from "@/lib/auth/client";

const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/overview");

function Shell({ title, subtitle, children, footer }: { title: string; subtitle: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[calc(100svh-10rem)] max-w-sm flex-col justify-center px-2 py-16">
      <Logo className="size-8" />
      <h1 className="mt-6 font-heading text-4xl tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      <div className="mt-8 space-y-4">{children}</div>
      {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
    </div>
  );
}

function Field({ id, label, ...props }: { id: string; label: ReactNode } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} {...props} />
    </div>
  );
}

function ErrorText({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="rounded-lg border border-signal/30 bg-signal-soft/50 px-3 py-2 text-sm text-foreground">
      {children}
    </p>
  ) : null;
}

function GoogleButton({ next }: { next: string }) {
  return (
    <Button asChild variant="outline" className="w-full">
      <a href={`/api/auth/google?intent=login&next=${encodeURIComponent(next)}`}>
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.8 3.3-8.1z" />
          <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23z" />
          <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9z" />
          <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z" />
        </svg>
        Continue with Google
      </a>
    </Button>
  );
}

function Or() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function NoAccounts() {
  return (
    <ErrorText>Accounts aren&apos;t available on this deployment yet: it has no database configured. The demo workspace and Measurement lab still work.</ErrorText>
  );
}

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const session = useSession();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(params.get("error"));
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await send("/api/auth/login", "POST", { email: f.get("email"), password: f.get("password") });
      await refreshSession();
      router.replace(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign in");
      setBusy(false);
    }
  }

  return (
    <Shell
      title="Sign in"
      subtitle="Your sites, events and connected Google Analytics."
      footer={
        <>
          New here?{" "}
          <Link href={`/signup${next !== "/overview" ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-foreground underline underline-offset-2">
            Create an account
          </Link>
        </>
      }
    >
      {session.config && !session.config.accounts ? <NoAccounts /> : null}
      {session.config?.google && (
        <>
          <GoogleButton next={next} />
          <Or />
        </>
      )}
      <form onSubmit={submit} className="space-y-4">
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <Field
          id="password"
          label={
            <span className="flex w-full justify-between">
              Password
              <Link href="/forgot" className="font-normal text-muted-foreground underline underline-offset-2">
                Forgot?
              </Link>
            </span>
          }
          type="password"
          autoComplete="current-password"
          required
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </Shell>
  );
}

export function SignupForm() {
  const params = useSearchParams();
  const router = useRouter();
  const session = useSession();
  const next = safeNext(params.get("next") ?? "/tracker");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await send("/api/auth/signup", "POST", { name: f.get("name"), email: f.get("email"), password: f.get("password") });
      await refreshSession();
      router.replace(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the account");
      setBusy(false);
    }
  }

  return (
    <Shell
      title="Create your account"
      subtitle="Free. Add your website, install one script tag, and your own funnels, campaigns and experiments fill in."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-foreground underline underline-offset-2">
            Sign in
          </Link>
        </>
      }
    >
      {session.config && !session.config.accounts ? <NoAccounts /> : null}
      {session.config?.google && (
        <>
          <GoogleButton next={next} />
          <Or />
        </>
      )}
      <form onSubmit={submit} className="space-y-4">
        <Field id="name" label="Name" autoComplete="name" maxLength={80} />
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={10} required />
        <p className="-mt-2 text-xs text-muted-foreground">At least 10 characters.</p>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </Button>
        <p className="text-xs leading-relaxed text-muted-foreground">
          We store your email, a salted hash of your password and the events your own sites send. See{" "}
          <Link href="/docs#privacy" className="underline underline-offset-2">
            privacy
          </Link>
          .
        </p>
      </form>
    </Shell>
  );
}

export function ForgotForm() {
  const session = useSession();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send("/api/auth/forgot", "POST", { email: new FormData(e.currentTarget).get("email") });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the email");
    }
    setBusy(false);
  }

  return (
    <Shell title="Reset your password" subtitle="We'll email you a link that works for one hour.">
      {session.config && !session.config.email ? (
        <ErrorText>Email isn&apos;t set up on this deployment, so password reset links can&apos;t be sent. Ask the site owner for help.</ErrorText>
      ) : sent ? (
        <p role="status" className="rounded-lg border bg-card px-3 py-2 text-sm">
          If an account uses that address, a reset link is on its way. Check your inbox and spam folder.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field id="email" label="Email" type="email" autoComplete="email" required />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
      <Link href="/login" className="block text-sm text-muted-foreground underline underline-offset-2">
        Back to sign in
      </Link>
    </Shell>
  );
}

export function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [error, setError] = useState<string | null>(token ? null : "This link is missing its token. Ask for a new one.");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send("/api/auth/reset", "POST", { token, password: new FormData(e.currentTarget).get("password") });
      await refreshSession();
      router.replace("/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't reset the password");
      setBusy(false);
    }
  }

  return (
    <Shell title="Choose a new password" subtitle="Other devices will be signed out.">
      <form onSubmit={submit} className="space-y-4">
        <Field id="password" label="New password" type="password" autoComplete="new-password" minLength={10} required />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="w-full" disabled={busy || !token}>
          {busy ? "Saving…" : "Save password"}
        </Button>
      </form>
    </Shell>
  );
}
