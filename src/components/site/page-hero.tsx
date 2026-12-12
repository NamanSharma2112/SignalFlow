import type { ReactNode } from "react";
import { Reveal } from "@/components/landing/reveal";

/** The heading block at the top of each site page. */
export function PageHero({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative px-4 pt-16 pb-14 text-center md:pt-24">
      <Reveal>
        <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
          <span className="size-1.5 rounded-full bg-signal" /> {eyebrow}
        </span>
      </Reveal>
      <h1 className="mx-auto mt-6 max-w-3xl font-heading text-5xl leading-[0.98] tracking-tight text-balance md:text-7xl">{title}</h1>
      {children ? <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">{children}</p> : null}
    </section>
  );
}
