"use client";

import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function TrackerSnippet() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "https://your-signalflow.app");
  const [copied, setCopied] = useState(false);
  const code = `<script src="${origin}/sf.js" data-site="my-site" defer></script>`;
  return (
    <div className="relative overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-2 border-b border-dashed px-4 py-2.5">
        <span className="size-2 rounded-full bg-foreground/15" />
        <span className="size-2 rounded-full bg-foreground/15" />
        <span className="size-2 rounded-full bg-foreground/15" />
        <span className="ml-2 font-mono text-[11px] text-muted-foreground">index.html</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }}
          className="ml-auto grid size-7 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
          aria-label={copied ? "Copied" : "Copy snippet"}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={copied ? "y" : "n"}
              initial={{ opacity: 0, scale: 0.6, filter: "blur(2px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.6, filter: "blur(2px)" }}
              transition={{ type: "spring", duration: 0.25, bounce: 0 }}
            >
              {copied ? <Check className="size-3.5 text-signal" /> : <Copy className="size-3.5" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[12.5px] leading-relaxed">
        <code>
          <span className="text-muted-foreground">{"<"}</span>
          <span className="text-signal">script</span> <span className="text-chart-4">src</span>=
          <span>&quot;{origin}/sf.js&quot;</span> <span className="text-chart-4">data-site</span>=<span>&quot;my-site&quot;</span>{" "}
          <span className="text-chart-4">defer</span>
          <span className="text-muted-foreground">{"></"}</span>
          <span className="text-signal">script</span>
          <span className="text-muted-foreground">{">"}</span>
          {"\n\n"}
          <span className="text-muted-foreground">{"// custom events, anywhere on the page"}</span>
          {"\n"}signalflow.<span className="text-chart-4">track</span>(&quot;added_to_cart&quot;, {"{"} sku: &quot;LN-204&quot; {"}"})
        </code>
      </pre>
    </div>
  );
}
