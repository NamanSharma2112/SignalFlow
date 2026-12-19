import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">404 · page_not_found</p>
      <h1 className="font-heading text-5xl tracking-tight">
        This page <em className="text-signal">dropped off.</em>
      </h1>
      <p className="max-w-md text-muted-foreground">
        The link may be old or mistyped. Every other step of the funnel is still here.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/" className="rounded-full bg-foreground px-4 py-2 text-sm text-background">
          Home
        </Link>
        <Link href="/lab" className="rounded-full border px-4 py-2 text-sm">
          Measurement lab
        </Link>
        <Link href="/case-study/ecommerce-measurement" className="rounded-full border px-4 py-2 text-sm">
          Case study
        </Link>
      </div>
    </main>
  );
}
