import { TEMPLATES } from "@/lib/templates";

/**
 * The truth the leak bench draws: the sample e-commerce funnel. Every number
 * the figure shows (column levels, readout, caption, marble routing) comes
 * from this one module.
 */
const STAGES = TEMPLATES.ecommerce.funnel;

export interface Gate {
  index: number;
  from: string;
  to: string;
  /** Share of visitors reaching `from` who continue to `to`. */
  rate: number;
  /** 1 − rate: the drop rate at this gate. */
  drop: number;
  benchmark: number;
  /** Visitors per 100 entering the funnel who are lost at this gate. */
  lost: number;
  /** Visitors per 100 who reach `from`. */
  reach: number;
}

export const GATES: Gate[] = STAGES.slice(1).map((stage, index) => {
  const reach = STAGES.slice(1, index + 1).reduce((share, s) => share * s.rate, 1) * 100;
  return {
    index,
    from: STAGES[index].label,
    to: stage.label,
    rate: stage.rate,
    drop: 1 - stage.rate,
    benchmark: stage.benchmark,
    reach,
    lost: reach * (1 - stage.rate),
  };
});

/** Visitors per 100 who make it all the way through. */
export const CONVERTED = STAGES.slice(1).reduce((share, s) => share * s.rate, 1) * 100;

/** The full scale of a column: 50 of every 100 visitors. */
export const COLUMN_SCALE = 50;

export const pct = (value: number) => `${Math.round(value * 100)}%`;
export const per100 = (value: number) => (value >= 10 ? value.toFixed(0) : value.toFixed(1));

/** The gate that loses the most visitors, and the one with the worst drop rate. */
export const BIGGEST = GATES.reduce((a, b) => (b.lost > a.lost ? b : a));
export const STEEPEST = GATES.reduce((a, b) => (b.drop > a.drop ? b : a));

export function readoutOf(selected: number) {
  if (selected >= GATES.length) return `Purchase · ${per100(CONVERTED)} of 100 convert`;
  const gate = GATES[selected];
  return `${gate.to} · ${pct(gate.drop)} drop · ${per100(gate.lost)} of 100 lost`;
}

export function spokenOf(selected: number) {
  if (selected >= GATES.length) return `Converted: ${per100(CONVERTED)} of every 100 visitors complete a purchase.`;
  const gate = GATES[selected];
  return `Gate ${selected + 1}, ${gate.from} to ${gate.to}: ${pct(gate.rate)} continue, ${pct(gate.drop)} drop. ${per100(gate.reach)} of every 100 visitors reach this gate and ${per100(gate.lost)} are lost here.`;
}

/**
 * Error diffusion instead of dice: each gate carries an accumulator, so the
 * marbles that pass a gate over any stretch of time match its rate exactly.
 */
export function makeRouter() {
  const acc = GATES.map(() => 0.5);
  return (gate: number) => {
    acc[gate] += GATES[gate].rate;
    if (acc[gate] >= 1) {
      acc[gate] -= 1;
      return true;
    }
    return false;
  };
}

/** The gates after the biggest leak: often steep, but they see little traffic. */
export const LATE = GATES.filter((g) => g.index > BIGGEST.index);
export const LATE_LOST = LATE.reduce((sum, g) => sum + g.lost, 0);
