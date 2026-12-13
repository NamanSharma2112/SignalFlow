"use client";

import { useMemo } from "react";
import {
  generateHistory,
  rangeDays,
  socialPosts,
  startOfDay,
  windowRows,
  type DayRow,
  type SocialPost,
} from "@/lib/data";
import { SEED_EXPERIMENTS } from "@/lib/experiments";
import { HISTORY_DAYS, type LiveData } from "@/lib/live/aggregate";
import { useLiveData, type LiveState } from "@/lib/live/client";
import { useWorkspace } from "@/lib/store";
import { TEMPLATES, type TemplateDef, type TemplateId } from "@/lib/templates";

function today() {
  return startOfDay(new Date());
}

/** Real rows for the template, or zeros while they load. */
function liveRows(t: TemplateDef, data: LiveData | null, anchor: number): DayRow[] {
  if (data) {
    return data.history.map((r) => ({ ...r, date: new Date(r.date) }));
  }
  return Array.from({ length: HISTORY_DAYS }, (_, i) => ({
    date: new Date(anchor - (HISTORY_DAYS - 1 - i) * 86_400_000),
    stages: new Array(t.funnel.length).fill(0),
    byChannel: {},
    engaged: 0,
    spend: 0,
    revenue: 0,
  }));
}

export interface LiveInfo {
  site: string;
  state: LiveState;
}

/**
 * Everything a page needs for the current template + date range. On sample
 * data it's generated; with a live site selected it's built from that site's
 * tracker events, in exactly the same shape, so pages don't need to care.
 */
export function useDataset(override?: TemplateId) {
  const ws = useWorkspace();
  const templateId = override ?? ws.template;
  const base = TEMPLATES[templateId];
  const days = rangeDays(ws.range);
  // Recomputed per render is cheap: generateHistory is memoised per template/day.
  const anchor = today();
  const anchorKey = anchor.getTime();
  const site = ws.source.kind === "live" ? ws.source.site : null;
  const liveState = useLiveData(site, templateId, days);

  return useMemo(() => {
    const data = liveState?.data ?? null;
    // Live channels are whatever the site's visitors actually came from; spend isn't known.
    const t: TemplateDef = liveState
      ? { ...base, channels: (data?.channels ?? []).map((c) => ({ id: c.id, label: c.label, share: 0, quality: 1, spend: 0 })) }
      : base;
    const history = liveState ? liveRows(t, data, anchorKey) : generateHistory(templateId, new Date(anchorKey));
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
    const live: LiveInfo | null = site && liveState ? { site, state: liveState } : null;
    return { t, days, range: ws.range, anchor: new Date(anchorKey), history, current, previous, posts, experiments, live };
  }, [templateId, anchorKey, days, ws.importedPosts, ws.experiments, ws.range, base, liveState, site]);
}
