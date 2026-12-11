import { cn } from "@/lib/utils";

/** Three rising bars feeding a signal dot: audience → funnel → growth. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("text-foreground", className)} aria-hidden>
      <rect x="0.5" y="0.5" width="23" height="23" rx="6.5" fill="currentColor" />
      <rect x="5" y="13" width="2.6" height="6" rx="1.3" className="fill-background" />
      <rect x="9.6" y="10" width="2.6" height="9" rx="1.3" className="fill-background" />
      <rect x="14.2" y="7" width="2.6" height="12" rx="1.3" className="fill-background" />
      <circle cx="18.6" cy="5.4" r="1.9" className="fill-signal" />
    </svg>
  );
}
