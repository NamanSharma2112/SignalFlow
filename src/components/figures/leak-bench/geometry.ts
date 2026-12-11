import {
  circleRing,
  corners,
  cylinder,
  insetPlan,
  knurl,
  lineOnTop,
  onTop,
  pathOf,
  planOutline,
  ring,
  segment,
  sideArc,
  sideSeam,
  slabOf,
  topTicks,
  type Flat,
  type Plan,
  type Point3,
  type SolidPaths,
} from "@/components/iso/iso-kit";
import * as Lathe from "@/components/iso/lathe.mjs";
import { CONVERTED, GATES } from "./model";
import {
  BACK_Y,
  BASE,
  BASE_H,
  BOARD,
  BOARD_FACE,
  BOARD_TOP,
  CHANNEL_Y,
  COL_D,
  COL_FACE,
  COL_H,
  COL_W,
  COL_Y,
  CONE_H,
  CONE_R,
  CONTROLLER,
  CONTROLLER_H,
  CONTROLLER_Z,
  FLOOR_T,
  FOOT_H,
  HOLE_R,
  HOPPER,
  JAR,
  JAR_H,
  JAR_R,
  LIP_H,
  LIP_Y,
  NOTCH,
  P,
  SPOUT_H,
  SPOUT_R,
  SPOUT_Z,
  TRAY_LEN,
  TRAY_Z,
  UNITS_PER_PCT,
  WALL_H,
  WALL_T,
  WIN_X0,
  WIN_X1,
  WIN_Z0,
  WIN_Z1,
  at,
  gateX,
  trayEnd,
  trayX,
} from "./view";

type Frame = { o: Point3; a: Point3; u: Point3; v: Point3 };
const G = Lathe as unknown as {
  frameAlong(o: Point3, a: Point3): Frame;
  solidOf(profile: number[][], F: Frame, P: unknown): SolidPaths;
  circleOf(F: Frame, s: number, r: number, P: unknown, steps?: number): string;
};

const solid = (plan: Plan, z: number, h: number, steps = 4, bevel = 0) => slabOf(plan, z, h, P, steps, bevel);
const join = (paths: string[]) => paths.join("");
const seg = (a: Point3, b: Point3) => segment(a, b, P);
const quad = (points: Point3[]) => pathOf(points.map(at), true);

/* ───────────────────────── Base ───────────────────────── */

const FEET = corners(BASE, 18);
const BASE_SCREWS = corners(BASE, 8);
const LABEL: Plan = { x: BASE.x + 16, y: BASE.y + BASE.d - 20, w: 48, d: 11, r: 2 };
const STRIP: Plan = { x: -96, y: BASE.y + BASE.d - 14, w: 252, d: 7, r: 1 };

export const BASE_ART = {
  halo: solid(BASE, -BASE_H - FOOT_H, BASE_H).fill,
  feet: FEET.map(([x, y]) => [cylinder(x, y, 7, -BASE_H - FOOT_H, 1.6, P, 28), cylinder(x, y, 5.4, -BASE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28)]),
  slab: solid(BASE, -BASE_H, BASE_H, 8, 1.6),
  groove: planOutline(insetPlan(BASE, 4.5), 0, P),
  screws: BASE_SCREWS.map(([x, y]) => at([x, y, 0])),
  screwRings: join(BASE_SCREWS.map(([x, y]) => ring(x, y, 2.2, 0, P, 16))),
  label: solid(LABEL, 0, 0.8, 3),
  labelLine: planOutline(insetPlan(LABEL, 1.6), 0.8, P),
  labelRule: join([0, 1, 2].map((row) => onTop([[LABEL.x + 7, LABEL.y + 3.3 + row * 2.2], [LABEL.x + (row === 1 ? 30 : 40), LABEL.y + 3.3 + row * 2.2]], 0.8, P))),
  labelScrews: [at([LABEL.x + 3.4, LABEL.y + LABEL.d / 2, 0.8]), at([LABEL.x + LABEL.w - 3.4, LABEL.y + LABEL.d / 2, 0.8])],
  strip: solid(STRIP, 0, 0.6, 2),
  ticks: topTicks(STRIP.x + 4, STRIP.x + STRIP.w - 4, 4, 5, STRIP.y + 0.6, 0.6, [2, 3.6], P),
};

/* ───────────────────────── Pegboard ───────────────────────── */

const BOARD_RAIL: Plan = { x: BOARD.x - 2, y: BOARD.y - 1, w: BOARD.w + 4, d: BOARD.d + 2, r: 1.5 };
const KICK: Plan = { x: BOARD.x + 6, y: BOARD_FACE, w: BOARD.w - 12, d: 4, r: 1 };

function pegHoles(): Flat[] {
  const out: Flat[] = [];
  for (let x = BOARD.x + 10; x <= BOARD.x + BOARD.w - 10; x += 10) {
    for (let z = 12; z <= BOARD_TOP - 8; z += 10) out.push(at([x, BOARD_FACE, z]));
  }
  return out;
}

export const BOARD_ART = {
  board: solid(BOARD, 0, BOARD_TOP, 3, 0.8),
  cap: solid(BOARD_RAIL, BOARD_TOP, 3, 3, 0.6),
  capScrews: [BOARD.x + 8, 0, BOARD.x + BOARD.w - 8].map((x) => at([x, BOARD.y + BOARD.d / 2, BOARD_TOP + 3])),
  kick: solid(KICK, 0, 4, 2),
  holes: pegHoles(),
};

/* Controller: one LED and one wire per gate. */
const LEDS: Point3[] = GATES.map((_, k) => [CONTROLLER.x + 14 + k * 8, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 13]);
export const CONTROLLER_ART = {
  box: solid(CONTROLLER, CONTROLLER_Z, CONTROLLER_H, 3, 0.6),
  lid: join([
    seg([CONTROLLER.x, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 18], [CONTROLLER.x + CONTROLLER.w, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 18]),
  ]),
  screws: [
    at([CONTROLLER.x + 3, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 20]),
    at([CONTROLLER.x + CONTROLLER.w - 3, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 20]),
    at([CONTROLLER.x + 3, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 2.5]),
    at([CONTROLLER.x + CONTROLLER.w - 3, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 2.5]),
  ],
  leds: LEDS.map((p) => at(p)),
  vent: join([0, 1, 2].map((row) => seg([CONTROLLER.x + 8, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 4 + row * 2.4], [CONTROLLER.x + CONTROLLER.w - 8, CONTROLLER.y + CONTROLLER.d, CONTROLLER_Z + 4 + row * 2.4]))),
};

/* ───────────────────────── Hopper ───────────────────────── */

const HOPPER_F = G.frameAlong([HOPPER[0], HOPPER[1], SPOUT_Z + SPOUT_H], [0, 0, 1]);
const CONE_TOP = SPOUT_Z + SPOUT_H + CONE_H;

function heap(): Flat[] {
  const out: Flat[] = [];
  const r = CONE_R - 4;
  for (let row = -3; row <= 3; row++) {
    for (let col = -4; col <= 4; col++) {
      const x = HOPPER[0] + col * 3.6 + (row % 2 ? 1.8 : 0);
      const y = HOPPER[1] + row * 3.6;
      if (Math.hypot(x - HOPPER[0], y - HOPPER[1]) > r) continue;
      out.push(at([x, y, CONE_TOP - 4 + 1.5 * Math.cos(col * 0.6)]));
    }
  }
  return out;
}

export const HOPPER_ART = {
  arm: solid({ x: HOPPER[0] - 4, y: BOARD_FACE, w: 8, d: HOPPER[1] - SPOUT_R - BOARD_FACE + 0.4, r: 1 }, SPOUT_Z + 1, 5, 2, 0.4),
  armScrews: [at([HOPPER[0] - 2, BOARD_FACE + 2.4, SPOUT_Z + 6]), at([HOPPER[0] + 2, BOARD_FACE + 2.4, SPOUT_Z + 6])],
  spout: cylinder(HOPPER[0], HOPPER[1], SPOUT_R, SPOUT_Z, SPOUT_H, P, 28, 0.4),
  spoutSeam: sideArc(HOPPER[0], HOPPER[1], SPOUT_R, SPOUT_Z + 2.4, P, 20),
  cone: G.solidOf(
    [
      [0, SPOUT_R + 0.6],
      [CONE_H, CONE_R],
    ],
    HOPPER_F,
    P,
  ),
  mouth: G.circleOf(HOPPER_F, CONE_H, CONE_R - 1.3, P, 64),
  rim: G.circleOf(HOPPER_F, CONE_H, CONE_R - 0.2, P, 64),
  heap: heap(),
};

/* ───────────────────────── Trays, gates and kickers ───────────────────────── */

export interface TrayArt {
  brackets: SolidPaths[];
  bracketScrews: Flat[];
  solenoid: SolidPaths;
  solenoidBands: string;
  solenoidScrews: Flat[];
  wire: { from: Flat; via: Flat[]; to: Flat };
  floor: SolidPaths;
  floorLine: string;
  back: SolidPaths[];
  plunger: SolidPaths;
  pad: SolidPaths;
  lip: SolidPaths[];
  lipScrews: Flat[];
  notchLine: string;
}

function trayArt(k: number): TrayArt {
  const x0 = trayX(k);
  const x1 = trayEnd(k);
  const gx = gateX(k);
  const z = TRAY_Z[k];
  const floor: Plan = { x: x0, y: BACK_Y, w: TRAY_LEN, d: LIP_Y + WALL_T - BACK_Y, r: 1.2 };
  const sol: Plan = { x: gx - 6, y: BOARD_FACE, w: 12, d: BACK_Y - BOARD_FACE + 1, r: 1.2 };
  const solTop = z + WALL_H + 2;
  const wireFrom: Point3 = [gx, BOARD_FACE, solTop + 0.2];
  // Each kicker's wire runs up the board in its own lane into the controller.
  let via: Point3[] = [];
  let to: Point3;
  if (k === GATES.length - 1) {
    to = [gx, BOARD_FACE, CONTROLLER_Z];
  } else {
    const lane = CONTROLLER_Z + 6 + (GATES.length - 2 - k) * 5.5;
    via = [[gx, BOARD_FACE, lane]];
    to = [CONTROLLER.x, BOARD_FACE, lane];
  }
  return {
    brackets: [x0 + 8, x1 - 12].map((bx) => solid({ x: bx, y: BOARD_FACE, w: 4, d: LIP_Y + WALL_T - BOARD_FACE - 2, r: 0.8 }, z - FLOOR_T - 7, 7, 2)),
    bracketScrews: [x0 + 10, x1 - 10].map((bx) => at([bx, BOARD_FACE, z - FLOOR_T - 3.5])),
    solenoid: solid(sol, z + 0.4, solTop - z - 0.4, 2, 0.5),
    solenoidBands: join([z + 3, z + 6].map((bz) => sideSeam(sol, bz, P, 2))),
    solenoidScrews: [at([gx - 3, BOARD_FACE + 1.6, solTop]), at([gx + 3, BOARD_FACE + 1.6, solTop])],
    wire: { from: at(wireFrom), via: via.map(at), to: at(to) },
    floor: solid(floor, z - FLOOR_T, FLOOR_T, 2, 0.4),
    floorLine: lineOnTop([x0 + 2, CHANNEL_Y], [x1 - 2, CHANNEL_Y], z, P),
    back: [
      solid({ x: x0, y: BACK_Y, w: gx - NOTCH - x0, d: WALL_T, r: 0.8 }, z, WALL_H, 2, 0.4),
      solid({ x: gx + NOTCH, y: BACK_Y, w: x1 - gx - NOTCH, d: WALL_T, r: 0.8 }, z, WALL_H, 2, 0.4),
    ],
    plunger: solid({ x: gx - 2.2, y: BACK_Y - 1, w: 4.4, d: 4, r: 0.8 }, z + 2, 3.6, 2),
    pad: solid({ x: gx - 4, y: BACK_Y + 3, w: 8, d: 1.4, r: 0.5 }, z + 1.2, 5.2, 2),
    lip: [
      solid({ x: x0, y: LIP_Y, w: gx - NOTCH - x0, d: WALL_T, r: 0.8 }, z, LIP_H, 2, 0.4),
      solid({ x: gx + NOTCH, y: LIP_Y, w: x1 - gx - NOTCH, d: WALL_T, r: 0.8 }, z, LIP_H, 2, 0.4),
    ],
    lipScrews: [x0 + 4, gx - NOTCH - 4, gx + NOTCH + 3, x1 - 4].map((sx) => at([sx, LIP_Y + WALL_T / 2, z + LIP_H])),
    notchLine: lineOnTop([gx - NOTCH, LIP_Y + WALL_T], [gx + NOTCH, LIP_Y + WALL_T], z, P),
  };
}

export const TRAY_ART = GATES.map((_, k) => trayArt(k));

/* ───────────────────────── Drop columns ───────────────────────── */

export interface ColumnArt {
  plinth: SolidPaths;
  body: SolidPaths;
  bodySeam: string;
  window: string;
  recessLeft: string;
  recessBottom: string;
  fill: string;
  level: string;
  marbles: Flat[];
  ticksMinor: string;
  ticksMajor: string;
  hole: string;
  holeRim: string;
  screws: Flat[];
}

const FACE = COL_FACE;
const RECESS = 1.4;

function columnArt(k: number, lostPct: number): ColumnArt {
  const gx = gateX(k);
  const plan: Plan = { x: gx - COL_W / 2, y: COL_Y, w: COL_W, d: COL_D, r: 2.4 };
  const plinth = insetPlan(plan, -1.6);
  const wx0 = gx + WIN_X0;
  const wx1 = gx + WIN_X1;
  const level = WIN_Z0 + lostPct * UNITS_PER_PCT;
  const inner = FACE - RECESS;
  const marbles: Flat[] = [];
  for (let row = 0, mz = WIN_Z0 + 1.3; mz < level - 0.9; row++, mz += 2.2) {
    for (let mx = wx0 + 1.4 + (row % 2 ? 1.2 : 0); mx < wx1 - 1; mx += 2.4) marbles.push(at([mx, inner, mz]));
  }
  const ticksMinor: string[] = [];
  const ticksMajor: string[] = [];
  for (let p = 0; p <= 50; p += 5) {
    const tz = WIN_Z0 + p * UNITS_PER_PCT;
    const major = p % 10 === 0;
    (major ? ticksMajor : ticksMinor).push(seg([wx1, FACE, tz], [wx1 + (major ? 4 : 2.4), FACE, tz]));
  }
  const hx = gx - 1;
  const hy = COL_Y + COL_D / 2;
  return {
    plinth: solid(plinth, 0, 2, 3, 0.4),
    body: solid(plan, 2, COL_H - 2, 3, 0.8),
    bodySeam: sideSeam(plan, COL_H - 5, P, 3),
    window: quad([
      [wx0, FACE, WIN_Z0],
      [wx1, FACE, WIN_Z0],
      [wx1, FACE, WIN_Z1],
      [wx0, FACE, WIN_Z1],
    ]),
    recessLeft: quad([
      [wx0, FACE, WIN_Z0],
      [wx0, inner, WIN_Z0],
      [wx0, inner, WIN_Z1],
      [wx0, FACE, WIN_Z1],
    ]),
    recessBottom: quad([
      [wx0, FACE, WIN_Z1],
      [wx1, FACE, WIN_Z1],
      [wx1, inner, WIN_Z1],
      [wx0, inner, WIN_Z1],
    ]),
    fill: quad([
      [wx0, inner, WIN_Z0],
      [wx1, inner, WIN_Z0],
      [wx1, inner, level],
      [wx0, inner, level],
    ]),
    level: pathOf([at([wx0, inner, level]), at([wx1, inner, level])]),
    marbles,
    ticksMinor: join(ticksMinor),
    ticksMajor: join(ticksMajor),
    hole: pathOf(circleRing(hx, hy, HOLE_R, 28).map(([x, y]) => at([x, y, COL_H])), true),
    holeRim: ring(hx, hy, HOLE_R + 1.2, COL_H, P, 28),
    screws: corners(plan, 2.6).map(([x, y]) => at([x, y, COL_H])),
  };
}

export const COLUMN_ART = GATES.map((gate, k) => columnArt(k, gate.lost));

/* ───────────────────────── Converted jar ───────────────────────── */

const VIEW = (58 * Math.PI) / 180;
const SLOT = 0.32;
const JAR_WIN_TOP = JAR_H - 10;
const onJar = (r: number, angle: number, z: number): Point3 => [JAR[0] + Math.cos(angle) * r, JAR[1] + Math.sin(angle) * r, z];

function jarStrip(r: number, z0: number, z1: number) {
  const out: Point3[] = [];
  for (let i = 0; i <= 8; i++) out.push(onJar(r, VIEW - SLOT + (i / 8) * SLOT * 2, z0));
  for (let i = 8; i >= 0; i--) out.push(onJar(r, VIEW - SLOT + (i / 8) * SLOT * 2, z1));
  return quad(out);
}

const JAR_LEVEL = WIN_Z0 + CONVERTED * UNITS_PER_PCT;

function jarTicks() {
  const minor: string[] = [];
  const major: string[] = [];
  const edge = VIEW + SLOT;
  for (let p = 0; WIN_Z0 + p * UNITS_PER_PCT <= JAR_WIN_TOP + 0.01; p += 5) {
    const tz = WIN_Z0 + p * UNITS_PER_PCT;
    const major_ = p % 10 === 0;
    const pts: Flat[] = [];
    for (let i = 0; i <= 4; i++) pts.push(at(onJar(JAR_R, edge + (i / 4) * (major_ ? 0.3 : 0.18), tz)));
    (major_ ? major : minor).push(pathOf(pts));
  }
  return { minor: join(minor), major: join(major) };
}

const JAR_TICKS = jarTicks();

function jarMarbles(): Flat[] {
  const out: Flat[] = [];
  for (let row = 0, z = WIN_Z0 + 1.2; z < JAR_LEVEL - 0.4; row++, z += 2.2) {
    for (let i = 0; i < 4; i++) out.push(at(onJar(JAR_R - 1.4, VIEW - SLOT + 0.12 + i * 0.15 + (row % 2 ? 0.07 : 0), z)));
  }
  return out;
}

export const JAR_ART = {
  foot: cylinder(JAR[0], JAR[1], JAR_R + 2, 0, 2, P, 48, 0.4),
  body: cylinder(JAR[0], JAR[1], JAR_R, 2, JAR_H - 2, P, 56, 0.8),
  band: cylinder(JAR[0], JAR[1], JAR_R + 0.8, JAR_H - 6, 4, P, 56),
  bandKnurl: knurl(JAR[0], JAR[1], JAR_R + 0.8, JAR_H - 6, JAR_H - 2, 44, P),
  mouth: pathOf(circleRing(JAR[0], JAR[1], JAR_R - 2.2, 48).map(([x, y]) => at([x, y, JAR_H])), true),
  rim: ring(JAR[0], JAR[1], JAR_R - 1, JAR_H, P, 48),
  window: jarStrip(JAR_R, WIN_Z0, JAR_WIN_TOP),
  fill: jarStrip(JAR_R - 1.2, WIN_Z0, JAR_LEVEL),
  level: pathOf(Array.from({ length: 9 }, (_, i) => at(onJar(JAR_R - 1.2, VIEW - SLOT + (i / 8) * SLOT * 2, JAR_LEVEL)))),
  marbles: jarMarbles(),
  ticksMinor: JAR_TICKS.minor,
  ticksMajor: JAR_TICKS.major,
};
