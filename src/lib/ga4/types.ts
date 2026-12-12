/** The shape the GA4 dashboard reads, whether it came from Google or the sample generator. */

export interface Ga4Totals {
  users: number;
  sessions: number;
  views: number;
  keyEvents: number;
  /** 0–1 */
  engagementRate: number;
  /** Seconds. */
  avgSessionDuration: number;
}

export interface Ga4Day {
  /** yyyy-mm-dd */
  date: string;
  users: number;
  sessions: number;
  views: number;
  keyEvents: number;
  /** 0–1 */
  engagementRate: number;
  /** The matching day of the previous period, when there is one. */
  previous?: { users: number; sessions: number; views: number; keyEvents: number; engagementRate: number };
}

export interface Ga4Report {
  source: "ga4" | "sample";
  propertyId: string;
  days: number;
  fetchedAt: number;
  totals: { current: Ga4Totals; previous: Ga4Totals };
  trend: Ga4Day[];
  channels: { name: string; sessions: number; keyEvents: number; engagementRate: number }[];
  pages: { path: string; views: number; users: number }[];
  /** Users who triggered each event, for funnels built from GA4 recommended events. */
  events: { name: string; count: number; users: number }[];
}

export type Ga4Response =
  | { connected: false; missing: string[] }
  | { connected: true; error: string }
  | ({ connected: true } & Ga4Report);

export const GA4_DAYS = [7, 30, 90] as const;
