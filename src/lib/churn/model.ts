import "server-only";

/**
 * Runs ChurnRate's XGBoost churn model in Node.
 *
 * `model.json` holds the 200 trees exported from ChurnRate's own training code
 * (`ml-service`), so the deployed site needs no Python service. Explanations
 * are exact TreeSHAP values, the same per-customer contributions ChurnRate's
 * service gets from `pred_contribs=True`.
 */
import raw from "./model.json";
import {
  featureVector,
  riskLevelFor,
  type ChurnFactor,
  type ChurnPrediction,
  type ModelFeatures,
} from "./features";

interface Tree {
  /** Split feature index, or -1 for a leaf. */
  f: number[];
  /** Split threshold, or the leaf value. */
  t: number[];
  l: number[];
  r: number[];
  /** Missing values go left. */
  d: number[];
  /** Training cover (sum of hessians) per node. */
  c: number[];
}

interface ExportedModel {
  version: string;
  metrics: Record<string, number>;
  baseScore: number;
  features: string[];
  labels: Record<string, string>;
  trees: Tree[];
}

const MODEL = raw as unknown as ExportedModel;
const N = MODEL.features.length;
const BASE_MARGIN = Math.log(MODEL.baseScore / (1 - MODEL.baseScore));

export const MODEL_INFO = { version: MODEL.version, metrics: MODEL.metrics };

/** XGBoost compares in float32: `x < threshold` goes left. */
function goesLeft(tree: Tree, node: number, x: Float32Array): boolean {
  const v = x[tree.f[node]];
  if (Number.isNaN(v)) return tree.d[node] === 1;
  return v < tree.t[node];
}

/* ---------------- TreeSHAP (Lundberg et al., algorithm 2) ----------------
 * Allocation-free port of the reference implementation: each recursion level
 * owns one block of these typed buffers, and a child copies its parent's path
 * into the next block. Trees are at most depth 6, so 16 x 16 is ample. */

const BLOCK = 16;
const PD = new Int32Array(BLOCK * BLOCK); // feature index
const PZ = new Float64Array(BLOCK * BLOCK); // zero fraction
const PO = new Float64Array(BLOCK * BLOCK); // one fraction
const PW = new Float64Array(BLOCK * BLOCK); // permutation weight

function extend(off: number, depth: number, z: number, o: number, d: number) {
  PD[off + depth] = d;
  PZ[off + depth] = z;
  PO[off + depth] = o;
  PW[off + depth] = depth === 0 ? 1 : 0;
  for (let i = depth - 1; i >= 0; i--) {
    PW[off + i + 1] += (o * PW[off + i] * (i + 1)) / (depth + 1);
    PW[off + i] = (z * PW[off + i] * (depth - i)) / (depth + 1);
  }
}

function unwind(off: number, depth: number, k: number) {
  const o = PO[off + k];
  const z = PZ[off + k];
  let next = PW[off + depth];
  for (let j = depth - 1; j >= 0; j--) {
    if (o !== 0) {
      const tmp = PW[off + j];
      PW[off + j] = (next * (depth + 1)) / ((j + 1) * o);
      next = tmp - (PW[off + j] * z * (depth - j)) / (depth + 1);
    } else {
      PW[off + j] = (PW[off + j] * (depth + 1)) / (z * (depth - j));
    }
  }
  for (let j = k; j < depth; j++) {
    PD[off + j] = PD[off + j + 1];
    PZ[off + j] = PZ[off + j + 1];
    PO[off + j] = PO[off + j + 1];
  }
}

function unwoundSum(off: number, depth: number, k: number): number {
  const o = PO[off + k];
  const z = PZ[off + k];
  let total = 0;
  if (o !== 0) {
    let next = PW[off + depth];
    for (let j = depth - 1; j >= 0; j--) {
      const tmp = next / ((j + 1) * o);
      total += tmp;
      next = PW[off + j] - tmp * z * (depth - j);
    }
  } else if (z !== 0) {
    for (let j = depth - 1; j >= 0; j--) total += PW[off + j] / ((depth - j) * z);
  }
  return total * (depth + 1);
}

function shapRecurse(
  tree: Tree, x: Float32Array, phi: Float64Array,
  node: number, level: number, depth: number, z: number, o: number, d: number,
) {
  const off = level * BLOCK;
  if (level > 0) {
    const parent = off - BLOCK;
    for (let i = 0; i < depth; i++) {
      PD[off + i] = PD[parent + i];
      PZ[off + i] = PZ[parent + i];
      PO[off + i] = PO[parent + i];
      PW[off + i] = PW[parent + i];
    }
  }
  extend(off, depth, z, o, d);

  const split = tree.f[node];
  if (split === -1) {
    const v = tree.t[node];
    for (let i = 1; i <= depth; i++) {
      phi[PD[off + i]] += unwoundSum(off, depth, i) * (PO[off + i] - PZ[off + i]) * v;
    }
    return;
  }

  const left = goesLeft(tree, node, x);
  const hot = left ? tree.l[node] : tree.r[node];
  const cold = left ? tree.r[node] : tree.l[node];
  let iz = 1;
  let io = 1;
  let len = depth;
  for (let k = 1; k <= depth; k++) {
    if (PD[off + k] === split) {
      iz = PZ[off + k];
      io = PO[off + k];
      unwind(off, depth, k);
      len = depth - 1;
      break;
    }
  }
  const cover = tree.c[node];
  shapRecurse(tree, x, phi, hot, level + 1, len + 1, (iz * tree.c[hot]) / cover, io, split);
  shapRecurse(tree, x, phi, cold, level + 1, len + 1, (iz * tree.c[cold]) / cover, 0, split);
}

function treeShap(tree: Tree, x: Float32Array, phi: Float64Array) {
  shapRecurse(tree, x, phi, 0, 0, 0, 1, 1, -1);
}

/* ---------------------------- Scoring ---------------------------- */

function margin(x: Float32Array): number {
  let sum = BASE_MARGIN;
  for (const tree of MODEL.trees) {
    let node = 0;
    while (tree.f[node] !== -1) node = goesLeft(tree, node, x) ? tree.l[node] : tree.r[node];
    sum += tree.t[node];
  }
  return sum;
}

/** Per-feature SHAP contributions (log-odds), in `MODEL.features` order. */
export function contributions(x: Float32Array): Float64Array {
  const phi = new Float64Array(N);
  for (const tree of MODEL.trees) treeShap(tree, x, phi);
  return phi;
}

/** Top five factors, shaped like ChurnRate's `top_factors`. */
function topFactors(phi: Float64Array): ChurnFactor[] {
  let total = 0;
  for (const v of phi) total += Math.abs(v);
  total ||= 1;
  return MODEL.features
    .map((feature, i) => ({ feature, value: phi[i] }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 5)
    .map(({ feature, value }) => ({
      feature,
      label: MODEL.labels[feature] ?? feature,
      impact: Math.round((value / total) * 10000) / 10000,
      direction: value > 0 ? "increases_risk" : "reduces_risk",
    }));
}

/** Churn probability only: ~0.01 ms a customer, cheap enough to score every row. */
export function score(features: ModelFeatures): number {
  return 1 / (1 + Math.exp(-margin(Float32Array.from(featureVector(features)))));
}

/** The factors behind one customer's score: ~1 ms, so it runs only for rows someone looks at. */
export function explain(features: ModelFeatures): ChurnFactor[] {
  return topFactors(contributions(Float32Array.from(featureVector(features))));
}

export function predict(id: string, features: ModelFeatures, withFactors = true): ChurnPrediction {
  const probability = score(features);
  return {
    id,
    probability: Math.round(probability * 10000) / 10000,
    riskLevel: riskLevelFor(probability),
    factors: withFactors ? explain(features) : [],
  };
}

/** Exposed for the parity check against ChurnRate's Python output. */
export const __test = { margin, contributions, BASE_MARGIN };
