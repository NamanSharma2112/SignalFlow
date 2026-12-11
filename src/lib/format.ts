import type { Format } from "@number-flow/react";
import type { MetricFormat } from "./templates";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

export function fmtNumber(v: number, opts: { compact?: boolean } = {}) {
  if (opts.compact && Math.abs(v) >= 10_000) return compact.format(v);
  return whole.format(v);
}

export function fmtPercent(v: number, digits = 1) {
  return `${(v * 100).toFixed(digits)}%`;
}

export function fmtCurrency(v: number, opts: { compact?: boolean } = {}) {
  if (opts.compact && Math.abs(v) >= 10_000) return `$${compact.format(v)}`;
  return `$${v.toLocaleString("en", { maximumFractionDigits: v < 100 ? 2 : 0 })}`;
}

export function fmtMetric(v: number, format: MetricFormat, opts: { compact?: boolean } = {}) {
  switch (format) {
    case "percent":
      return fmtPercent(v);
    case "currency":
      return fmtCurrency(v, opts);
    default:
      return fmtNumber(v, opts);
  }
}

export function fmtDelta(v: number) {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v * 100).toFixed(1)}%`;
}

export function fmtDate(d: Date, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return d.toLocaleDateString("en", opts);
}

export function timeAgo(ts: number, now: number) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 5) return "now";
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.round(m / 60)}h`;
}

/** NumberFlow format options per metric. */
export function flowFormat(format: MetricFormat): Format {
  switch (format) {
    case "percent":
      return { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 };
    case "currency":
      return { style: "currency", currency: "USD", maximumFractionDigits: 0 };
    default:
      return { maximumFractionDigits: 0 };
  }
}
