"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Page, PageHeader } from "@/components/dashboard/primitives";
import { InsightCard } from "@/components/views/insight-card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDataset } from "@/hooks/use-dataset";
import { generateInsights, type InsightKind } from "@/lib/insights";

export function InsightsView() {
  const { t, current, previous, posts, experiments, days, live } = useDataset();
  const [kind, setKind] = useState<InsightKind | "all">("all");
  const all = useMemo(
    () => generateInsights(t, current, previous, posts, experiments),
    [t, current, previous, posts, experiments],
  );
  const list = kind === "all" ? all : all.filter((i) => i.kind === kind);

  return (
    <Page>
      <PageHeader
        eyebrow={`Recommendations · ${all.length} found · last ${days} days`}
        title="What should you do next?"
        description="Transparent, rule-based insights from your funnel, channels, content and experiments. Each one shows its evidence and can become an experiment in one click."
        actions={
          <ToggleGroup type="single" size="sm" variant="outline" value={kind} onValueChange={(v) => v && setKind(v as typeof kind)} aria-label="Filter">
            <ToggleGroupItem value="all" className="text-xs">All</ToggleGroupItem>
            <ToggleGroupItem value="warning" className="text-xs">Attention</ToggleGroupItem>
            <ToggleGroupItem value="opportunity" className="text-xs">Opportunities</ToggleGroupItem>
            <ToggleGroupItem value="win" className="text-xs">Wins</ToggleGroupItem>
          </ToggleGroup>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((i, idx) => (
          // Rare, first-look content: a short stagger by priority (most important first).
          <motion.div
            key={`${t.id}-${i.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", duration: 0.4, bounce: 0, delay: Math.min(idx, 6) * 0.05 }}
          >
            <InsightCard insight={i} sample={!live} />
          </motion.div>
        ))}
        {!list.length && <p className="text-sm text-muted-foreground">Nothing in this category for the selected period.</p>}
      </div>
    </Page>
  );
}
