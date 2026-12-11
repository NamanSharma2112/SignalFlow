"use client";

import { useMemo } from "react";
import {
  generateHistory,
  rangeDays,
  socialPosts,
  startOfDay,
  windowRows,
  type SocialPost,
} from "@/lib/data";
import { SEED_EXPERIMENTS } from "@/lib/experiments";
import { useWorkspace } from "@/lib/store";
import { TEMPLATES, type TemplateId } from "@/lib/templates";

function today() {
  return startOfDay(new Date());
}

/** Everything a page needs for the current template + date range. */
export function useDataset(override?: TemplateId) {
  const ws = useWorkspace();
  const templateId = override ?? ws.template;
  const t = TEMPLATES[templateId];
  const days = rangeDays(ws.range);
  // Recomputed per render is cheap: generateHistory is memoised per template/day.
  const anchor = today();
  const anchorKey = anchor.getTime();

  return useMemo(() => {
    const history = generateHistory(templateId, new Date(anchorKey));
    const { current, previous } = windowRows(history, days);
    const sample = socialPosts(templateId, new Date(anchorKey));
    const imported: SocialPost[] = ws.importedPosts.map((p) => ({ ...p, date: new Date(p.date) }));
    const cutoff = anchorKey - days * 86_400_000;
    const posts = [...imported, ...sample]
      .filter((p) => p.date.getTime() > cutoff)
      .sort((a, b) => b.date.getTime() - a.date.getTime());
    const experiments = [
      ...ws.experiments.filter((e) => e.id.startsWith(templateId)),
      ...SEED_EXPERIMENTS[templateId],
    ];
    return { t, days, range: ws.range, anchor: new Date(anchorKey), history, current, previous, posts, experiments };
  }, [templateId, anchorKey, days, ws.importedPosts, ws.experiments, ws.range, t]);
}
