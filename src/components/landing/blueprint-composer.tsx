"use client";

import { ArrowUp } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setWorkspace } from "@/lib/store";
import type { TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";
import "./blueprint.css";

const KINDS: { id: TemplateId; label: string }[] = [
  { id: "business", label: "Business" },
  { id: "ecommerce", label: "Store" },
  { id: "creator", label: "Creator" },
];

const BUILD_MS = 1150;

/**
 * The hero search block. On load it draws itself as a blueprint: a dot grid,
 * a dotted outline that grows to size with a live size readout, dotted frames
 * around each control, then the real controls sharpen in and the scaffold
 * fades into a soft glow. The timeline is pure CSS (see blueprint.css), so it
 * plays before hydration; JS only writes the measurement labels.
 */
export function BlueprintComposer() {
  const router = useRouter();
  const root = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<TemplateId>("ecommerce");
  const [query, setQuery] = useState("");

  // Write the live "W × H t+0.00s" readout and each part's size, straight to the DOM.
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const outline = node.querySelector<HTMLElement>(".bp-outline");
    const label = node.querySelector<HTMLElement>("[data-bp-size]");
    const parts = [...node.querySelectorAll<HTMLElement>(".bp-part")];
    const write = () => {
      for (const part of parts) {
        const { width, height } = part.getBoundingClientRect();
        part.dataset.size = `${Math.round(width)} × ${Math.round(height)}`;
      }
    };
    write();
    if (!outline || !label || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const { width, height } = outline.getBoundingClientRect();
      label.textContent = `${Math.round(width)} × ${Math.round(height)}  t+${((now - start) / 1000).toFixed(2)}s`;
      if (now - start < BUILD_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = query.trim();
    let name: string | undefined;
    try {
      if (/^[\w-]+(\.[\w-]+)+/.test(text) || text.startsWith("http")) name = new URL(text.startsWith("http") ? text : `https://${text}`).hostname.replace(/^www\./, "");
    } catch {
      name = undefined;
    }
    setWorkspace({ template: kind, ...(name ? { name } : {}) });
    window.signalflow?.track("landing_search", { template: kind, kind: name ? "url" : text ? "question" : "empty" });
    router.push("/start");
  }

  return (
    <form ref={root} onSubmit={submit} className="bp relative mx-auto w-full max-w-[560px] text-left" aria-label="Start with your site or a question">
      {/* Scaffold: decorative, gone once built. */}
      <div aria-hidden className="bp-grid" />
      <div aria-hidden className="bp-glow" />
      <div aria-hidden className="bp-outline">
        <span className="bp-outline-label" data-bp-size>
        </span>
        <i className="bp-handle" data-at="tl" />
        <i className="bp-handle" data-at="tr" />
        <i className="bp-handle" data-at="bl" />
        <i className="bp-handle" data-at="br" />
      </div>

      <div className="bp-surface relative rounded-[20px]">
        <label htmlFor="bp-query" className="sr-only">
          Your website or a question about your growth
        </label>
        <div className="bp-part mx-3 mt-3 rounded-lg px-1" data-label-at="end" style={{ "--i": 0 } as React.CSSProperties}>
          <input
            id="bp-query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Paste your site, or ask “why did checkout drop?”"
            autoComplete="off"
            spellCheck={false}
            className="bp-in block h-9 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground/70"
            style={{ "--i": 0 } as React.CSSProperties}
          />
        </div>
        <div className="flex items-center gap-3 px-3 pt-2 pb-3">
          <div
            role="radiogroup"
            aria-label="What are you growing?"
            className="bp-part bp-in relative inline-grid grid-cols-3 rounded-full bg-muted p-[3px]"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            {KINDS.map((k) => {
              const on = k.id === kind;
              return (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setKind(k.id)}
                  className={cn("relative h-7 rounded-full px-3 text-[13px] font-medium transition-colors duration-150", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {on && (
                    <motion.span
                      layoutId="bp-kind"
                      className="absolute inset-0 rounded-full bg-card shadow-[0_1px_2px_oklch(0_0_0/0.08),0_0_0_1px_oklch(0_0_0/0.05)]"
                      transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                    />
                  )}
                  <span className="relative">{k.label}</span>
                </button>
              );
            })}
          </div>
          <span className="bp-part bp-in ml-auto hidden font-mono text-[11px] text-muted-foreground sm:inline" style={{ "--i": 2 } as React.CSSProperties}>
            sample data · no sign-up
          </span>
          <button
            type="submit"
            aria-label="Analyse"
            className="bp-part bp-in grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform duration-150 active:scale-[0.97] max-sm:ml-auto"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
