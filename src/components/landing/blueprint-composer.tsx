"use client";

import { ArrowUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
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
/** When the last scaffold frame has faded (see blueprint.css). */
const BUILT_MS = 1500;
/** How long the "reading" view shows before onboarding opens. */
const READ_MS = 1400;

type Sent = { kind: TemplateId; name?: string; question?: string };

/**
 * The hero search block. On load it draws itself as a blueprint: a dot grid,
 * a dotted outline that grows to size with a live size readout, dotted frames
 * around each control, then the real controls sharpen in and the scaffold
 * fades into a soft glow. The timeline is pure CSS (see blueprint.css), so it
 * plays before hydration; JS only writes the measurement labels.
 *
 * On submit the arrow turns into a thinking orb in place and the controls
 * crossfade into a "reading your site" view, then onboarding opens.
 */
export function BlueprintComposer() {
  const router = useRouter();
  const root = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<TemplateId>("ecommerce");
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const { resolvedTheme } = useTheme();
  const reduced = useReducedMotion();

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
    // Once built, drop the scaffold for good.
    const built = () => {
      node.dataset.built = "";
    };
    if (!outline || !label || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      built();
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const { width, height } = outline.getBoundingClientRect();
      label.textContent = `${Math.round(width)} × ${Math.round(height)}  t+${((now - start) / 1000).toFixed(2)}s`;
      if (now - start < BUILD_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const done = window.setTimeout(built, BUILT_MS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(done);
    };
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
    if (sent) return;
    setWorkspace({ template: kind, ...(name ? { name } : {}) });
    window.signalflow?.track("landing_search", { template: kind, kind: name ? "url" : text ? "question" : "empty" });
    router.prefetch("/start");
    setSent({ kind, name, question: !name && text ? text : undefined });
  }

  // Show the reading view for a beat, then open onboarding.
  useEffect(() => {
    if (!sent) return;
    const id = window.setTimeout(() => router.push("/start"), READ_MS);
    return () => window.clearTimeout(id);
  }, [sent, router]);

  const blur = reduced ? "blur(0px)" : "blur(4px)";
  const shown = { opacity: 1, filter: "blur(0px)" };
  const hidden = { opacity: 0, filter: blur };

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

      <div className="bp-surface relative grid rounded-[20px]">
        <motion.div
          inert={sent !== null}
          className="[grid-area:1/1]"
          initial={false}
          animate={sent ? hidden : shown}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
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
            {/* Holds the submit button's place: the button sits above both views. */}
            <span aria-hidden className="size-9 shrink-0 max-sm:ml-auto" />
          </div>
        </motion.div>
        <motion.div
          className="[grid-area:1/1]"
          initial={false}
          animate={sent ? shown : hidden}
          transition={{ duration: 0.3, delay: sent ? 0.08 : 0, ease: [0.23, 1, 0.32, 1] }}
        >
          <Reading sent={sent} />
        </motion.div>
        <span className="absolute right-3 bottom-3">
          <button
            type="submit"
            aria-label={sent ? "Reading your site" : "Analyse"}
            aria-busy={sent !== null}
            className="bp-part bp-in grid size-9 place-items-center rounded-full bg-foreground text-background transition-transform duration-150 active:scale-[0.97]"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            {sent ? (
              <ThinkingOrb state="searching" size={20} theme={resolvedTheme === "dark" ? "light" : "dark"} aria-label="Reading" />
            ) : (
              <ArrowUp className="size-4" />
            )}
          </button>
        </span>
      </div>
    </form>
  );
}

const KIND_LABEL: Record<TemplateId, string> = { business: "business", ecommerce: "store", creator: "creator" };

/** What SignalFlow is about to do with the input, while it loads. */
function Reading({ sent }: { sent: Sent | null }) {
  const title = sent?.name ? `Reading ${sent.name}` : sent?.question ? "Finding the leak" : "Setting up your workspace";
  const detail = sent?.question ? `“${sent.question}”` : `Mapping a ${KIND_LABEL[sent?.kind ?? "ecommerce"]} funnel on sample data`;
  return (
    <div inert={sent === null} className="flex h-full flex-col justify-center gap-1 px-5 py-4 pr-16" aria-live="polite">
      <p className="text-[15px] font-medium">{sent ? `${title}…` : ""}</p>
      <p className="truncate text-sm text-muted-foreground">{sent ? detail : ""}</p>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">visits → drop rates → the biggest leak</p>
    </div>
  );
}
