import { cn } from "@/lib/utils";

/** A "+" registration mark where a dashed rule meets the page rails. */
export function Cross({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 11 11" aria-hidden className={cn("pointer-events-none absolute size-[11px] text-foreground/35", className)}>
      <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** A dashed horizontal rule across the page frame, with crosses on both rails. */
export function Rule({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative h-px", className)}>
      <div className="absolute inset-x-[-12px] top-0 border-t border-dashed border-foreground/15" />
      <Cross className="-top-[5px] -left-[5.5px]" />
      <Cross className="-top-[5px] -right-[5.5px]" />
    </div>
  );
}

/** Section label: a pill on a hairline, with a dot at each end of the line. */
export function SectionPill({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-3" aria-hidden>
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-foreground/20 sm:w-28" />
      <span className="size-1.5 rounded-full border border-foreground/25" />
      <span className="rounded-md border bg-card px-3 py-1 text-[13px] font-medium shadow-[0_1px_0_0_oklch(0_0_0/0.03)]">{children}</span>
      <span className="size-1.5 rounded-full border border-foreground/25" />
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-foreground/20 sm:w-28" />
    </div>
  );
}

export function SectionHead({ pill, title, children }: { pill: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <SectionPill>{pill}</SectionPill>
      <h2 className="mt-6 font-heading text-5xl leading-[1] tracking-tight text-balance md:text-6xl">{title}</h2>
      {children ? <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground text-pretty">{children}</p> : null}
    </div>
  );
}
