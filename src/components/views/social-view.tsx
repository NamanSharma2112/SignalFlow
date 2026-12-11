"use client";

import { Download, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  BarXAxis,
  ChartTooltip,
  Grid,
  XAxis,
} from "@/components/charts";
import { KpiCard, LegendDot, Page, PageHeader, Panel, SERIES_COLORS } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDataset } from "@/hooks/use-dataset";
import {
  PLATFORMS,
  followerSeries,
  postEngagement,
  type ContentType,
  type Platform,
  type SocialPost,
} from "@/lib/data";
import { fmtDate, fmtNumber, fmtPercent } from "@/lib/format";
import { setWorkspace } from "@/lib/store";
import { cn } from "@/lib/utils";

type SortKey = "reach" | "engagement" | "profileVisits" | "linkClicks";

const CSV_HEADERS = ["date", "platform", "type", "title", "reach", "likes", "comments", "shares", "saves", "profile_visits", "link_clicks"];

function parseCsv(text: string): SocialPost[] {
  const lines = text.trim().split(/\r?\n/);
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (k: string) => header.indexOf(k);
  if (idx("date") < 0 || idx("reach") < 0) throw new Error("CSV needs at least `date` and `reach` columns.");
  // Minimal CSV: supports quoted titles containing commas.
  const split = (line: string) => line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) ?? [];
  const num = (v: string | undefined) => Math.max(0, Number(v) || 0);
  return lines.slice(1).filter(Boolean).map((line, i) => {
    const c = split(line);
    const platform = (PLATFORMS.find((p) => p.toLowerCase() === c[idx("platform")]?.toLowerCase()) ?? "Instagram") as Platform;
    const date = new Date(c[idx("date")]);
    if (Number.isNaN(date.getTime())) throw new Error(`Row ${i + 2}: invalid date.`);
    return {
      id: `import-${Date.now()}-${i}`,
      date,
      platform,
      type: ((c[idx("type")] || "Photo") as ContentType),
      title: c[idx("title")] || "Imported post",
      reach: num(c[idx("reach")]),
      likes: num(c[idx("likes")]),
      comments: num(c[idx("comments")]),
      shares: num(c[idx("shares")]),
      saves: num(c[idx("saves")]),
      profileVisits: num(c[idx("profile_visits")]),
      linkClicks: num(c[idx("link_clicks")]),
      source: "import" as const,
    };
  });
}

export function SocialView() {
  const d = useDataset();
  const { t, posts, days, anchor } = d;
  const [sort, setSort] = useState<SortKey>("profileVisits");
  const fileRef = useRef<HTMLInputElement>(null);

  const followers = useMemo(() => followerSeries(t.id, anchor, days), [t.id, anchor, days]);
  const last = followers[followers.length - 1];
  const first = followers[0];
  const totalNow = PLATFORMS.reduce((a, p) => a + last[p], 0);
  const totalThen = PLATFORMS.reduce((a, p) => a + first[p], 0);

  const totals = useMemo(() => {
    const reach = posts.reduce((a, p) => a + p.reach, 0);
    const inter = posts.reduce((a, p) => a + p.likes + p.comments + p.shares + p.saves, 0);
    const profile = posts.reduce((a, p) => a + p.profileVisits, 0);
    const clicks = posts.reduce((a, p) => a + p.linkClicks, 0);
    return { reach, eng: reach ? inter / reach : 0, profile, clicks };
  }, [posts]);

  const byType = useMemo(() => {
    const m = new Map<string, { reach: number; inter: number; profile: number; n: number }>();
    for (const p of posts) {
      const v = m.get(p.type) ?? { reach: 0, inter: 0, profile: 0, n: 0 };
      v.reach += p.reach;
      v.inter += p.likes + p.comments + p.shares + p.saves;
      v.profile += p.profileVisits;
      v.n++;
      m.set(p.type, v);
    }
    return [...m.entries()]
      .map(([type, v]) => ({
        // Short axis labels; six formats share a narrow panel.
        type: type === "Long-form" ? "Video" : type === "Text post" ? "Text" : type,
        engagement: +(100 * (v.inter / Math.max(1, v.reach))).toFixed(2),
        profileRate: +(100 * (v.profile / Math.max(1, v.reach))).toFixed(2),
        posts: v.n,
      }))
      .sort((a, b) => b.profileRate - a.profileRate);
  }, [posts]);

  const sorted = useMemo(() => {
    const key = (p: SocialPost) => (sort === "engagement" ? postEngagement(p) : p[sort]);
    return [...posts].sort((a, b) => key(b) - key(a)).slice(0, 8);
  }, [posts, sort]);

  const spark = (fn: (p: SocialPost) => number) =>
    [...posts].reverse().map((p) => ({ date: p.date, value: fn(p) }));

  async function onImport(file: File) {
    try {
      const parsed = parseCsv(await file.text());
      setWorkspace((s) => ({
        importedPosts: [...parsed.map((p) => ({ ...p, date: p.date.toISOString() })), ...s.importedPosts].slice(0, 500),
      }));
      toast.success(`Imported ${parsed.length} posts`, { description: "They now appear alongside sample data, tagged “Imported”." });
    } catch (e) {
      toast.error("Couldn't import that CSV", { description: e instanceof Error ? e.message : String(e) });
    }
  }

  const imported = posts.filter((p) => p.source === "import").length;

  return (
    <Page>
      <PageHeader
        eyebrow={`Social intelligence · last ${days} days`}
        title="Which content grows your audience — not just your likes?"
        description="Bring social performance into the same workspace as your website. Import a CSV export from any platform; sample posts fill the gaps until you do."
        actions={
          <>
            <Button asChild variant="ghost" size="sm">
              <a href="/sample-social.csv" download>
                <Download data-icon="inline-start" /> CSV template
              </a>
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImport(f);
                e.target.value = "";
              }}
            />
            <Button size="sm" onClick={() => fileRef.current?.click()}>
              <Upload data-icon="inline-start" /> Import CSV
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard label="Followers" hint="Across connected platforms" value={totalNow} format="number" change={(totalNow - totalThen) / totalThen} series={followers.map((f) => ({ date: f.date, value: PLATFORMS.reduce((a, p) => a + f[p], 0) }))} />
        <KpiCard label="Reach" hint="Sum of post reach in range" value={totals.reach} format="number" series={spark((p) => p.reach)} color="var(--chart-2)" />
        <KpiCard label="Engagement rate" hint="(Likes + comments + shares + saves) ÷ reach" value={totals.eng} format="percent" series={spark(postEngagement)} color="var(--chart-3)" />
        <KpiCard label="Profile visits" hint="Visits to your profile from posts" value={totals.profile} format="number" series={spark((p) => p.profileVisits)} color="var(--chart-4)" />
        <KpiCard label="Link clicks" hint="Clicks on bio and post links" value={totals.clicks} format="number" series={spark((p) => p.linkClicks)} color="var(--chart-5)" />
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Panel
          className="xl:col-span-3"
          title="Audience growth"
          description="Followers by platform"
          action={
            <div className="hidden flex-wrap gap-3 sm:flex">
              {PLATFORMS.map((p, i) => (
                <LegendDot key={p} color={SERIES_COLORS[i]} label={p} />
              ))}
            </div>
          }
        >
          <AreaChart key={`${t.id}-${days}`} data={followers} aspectRatio="2.2 / 1" stacked margin={{ left: 8, right: 8 }}>
            <Grid horizontal fadeHorizontal />
            {PLATFORMS.map((p, i) => (
              <Area key={p} dataKey={p} stroke={SERIES_COLORS[i]} fill={SERIES_COLORS[i]} fillOpacity={0.25} strokeWidth={1.5} />
            ))}
            <XAxis />
            <ChartTooltip
              rows={(pt) => PLATFORMS.map((p, i) => ({ color: SERIES_COLORS[i], label: p, value: fmtNumber(Number(pt[p])) }))}
            />
          </AreaChart>
        </Panel>

        <Panel className="xl:col-span-2" title="Engagement by content type" description="Engagement rate vs. profile-visit rate, %">
          <BarChart key={`${t.id}-${days}-${byType.length}`} data={byType} xDataKey="type" aspectRatio="1.5 / 1">
            <Grid horizontal />
            <Bar dataKey="engagement" fill="var(--chart-6)" lineCap="round" />
            <Bar dataKey="profileRate" fill="var(--chart-1)" lineCap="round" />
            <BarXAxis />
            <ChartTooltip
              rows={(p) => [
                { color: "var(--chart-6)", label: "Engagement", value: `${p.engagement}%` },
                { color: "var(--chart-1)", label: "Profile visits", value: `${p.profileRate}%` },
              ]}
            />
          </BarChart>
          <div className="mt-3 flex gap-4">
            <LegendDot color="var(--chart-6)" label="Engagement" />
            <LegendDot color="var(--chart-1)" label="Profile-visit rate" />
          </div>
        </Panel>
      </div>

      <Panel
        title="Top content"
        description={imported ? `${imported} imported posts in range` : "Sample posts · import a CSV to analyse your own"}
        action={
          <ToggleGroup type="single" size="sm" variant="outline" value={sort} onValueChange={(v) => v && setSort(v as SortKey)} aria-label="Sort posts by">
            <ToggleGroupItem value="profileVisits" className="text-xs">Profile visits</ToggleGroupItem>
            <ToggleGroupItem value="reach" className="text-xs">Reach</ToggleGroupItem>
            <ToggleGroupItem value="engagement" className="text-xs">Engagement</ToggleGroupItem>
            <ToggleGroupItem value="linkClicks" className="hidden text-xs sm:flex">Clicks</ToggleGroupItem>
          </ToggleGroup>
        }
        bodyClassName="px-0 pb-2"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-5 py-2 font-normal">Post</th>
                <th className="px-3 py-2 font-normal">Type</th>
                <th className="px-3 py-2 text-right font-normal">Reach</th>
                <th className="px-3 py-2 text-right font-normal">Engagement</th>
                <th className="px-3 py-2 text-right font-normal">Saves</th>
                <th className="px-3 py-2 text-right font-normal">Profile visits</th>
                <th className="px-5 py-2 text-right font-normal">Link clicks</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-accent/40">
                  <td className="max-w-[320px] px-5 py-2.5">
                    <p className="truncate font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.platform} · {fmtDate(p.date)}
                      {p.source === "import" && (
                        <Badge variant="secondary" className="ml-2 h-4 px-1.5 text-[10px]">Imported</Badge>
                      )}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">{p.type}</td>
                  <Num v={fmtNumber(p.reach, { compact: true })} active={sort === "reach"} />
                  <Num v={fmtPercent(postEngagement(p))} active={sort === "engagement"} />
                  <Num v={fmtNumber(p.saves)} />
                  <Num v={fmtNumber(p.profileVisits)} active={sort === "profileVisits"} />
                  <Num v={fmtNumber(p.linkClicks)} active={sort === "linkClicks"} last />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <p className="text-xs text-muted-foreground">
        CSV columns: <code className="font-mono">{CSV_HEADERS.join(", ")}</code>. Platform APIs come later; CSV keeps the MVP honest and portable.
      </p>
    </Page>
  );
}

function Num({ v, active, last }: { v: string; active?: boolean; last?: boolean }) {
  return (
    <td className={cn("px-3 py-2.5 text-right font-mono text-xs tabular", last && "pr-5", active ? "text-foreground" : "text-muted-foreground")}>
      {v}
    </td>
  );
}
