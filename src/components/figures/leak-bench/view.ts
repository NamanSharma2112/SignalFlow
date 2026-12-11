import { iso, type Flat, type Plan, type Point3, type Projection } from "@/components/iso/iso-kit";
import { GATES } from "./model";

export const WIDTH = 680;
export const HEIGHT = 430;
const PAD = 26;
export const AZIMUTH = 58;

/* Base plate on feet. */
export const BASE: Plan = { x: -172, y: -56, w: 344, d: 106, r: 9 };
export const BASE_H = 10;
export const FOOT_H = 5;

/* The pegboard the cascade hangs on. Its front face is y = BOARD_FACE. */
export const BOARD: Plan = { x: -162, y: -50, w: 324, d: 8, r: 1.5 };
export const BOARD_FACE = BOARD.y + BOARD.d; // -42
export const BOARD_TOP = 128;

/* Trays: one per gate, stepping down toward the viewer. */
export const TRAY_LEN = 62;
export const TRAY_PITCH = 70;
export const TRAY_X0 = -138;
export const TRAY_Z = [104, 86, 68, 50];
export const FLOOR_T = 3;
export const BACK_Y = -36; // back wall from BACK_Y to BACK_Y + 3
export const WALL_T = 3;
export const WALL_H = 7;
export const LIP_Y = -21; // front lip from LIP_Y to LIP_Y + 3
export const LIP_H = 4;
export const CHANNEL_Y = (BACK_Y + WALL_T + LIP_Y) / 2; // −27
export const GATE_AT = 48; // gate position from the tray's start
export const NOTCH = 7; // half-width of the gap in the lip and the wall at the gate

export const trayX = (k: number) => TRAY_X0 + k * TRAY_PITCH;
export const gateX = (k: number) => trayX(k) + GATE_AT;
export const trayEnd = (k: number) => trayX(k) + TRAY_LEN;

/* Marbles. */
export const BALL_R = 3.2;

/* Drop columns in front: one per gate, under the gate. */
export const COL_Y = 6;
export const COL_D = 20;
export const COL_FACE = COL_Y + COL_D; // 26
export const COL_W = 22;
export const COL_H = 44;
export const WIN_Z0 = 4;
export const WIN_Z1 = 40;
export const WIN_X0 = -7; // relative to the gate x
export const WIN_X1 = 3;
export const UNITS_PER_PCT = (WIN_Z1 - WIN_Z0) / 50;
export const HOLE_R = 5;

/* The converted jar at the end of the last tray. */
export const JAR: Point3 = [150, CHANNEL_Y, 0];
export const JAR_R = 12;
export const JAR_H = 36;

/* Hopper (the literal funnel) over the first tray. */
export const HOPPER: Point3 = [trayX(0) + 8, CHANNEL_Y, 0];
export const SPOUT_Z = TRAY_Z[0] + 7;
export const SPOUT_H = 7;
export const SPOUT_R = 4.6;
export const CONE_H = 20;
export const CONE_R = 19;

/* Controller box on the board. */
export const CONTROLLER: Plan = { x: 66, y: BOARD_FACE, w: 60, d: 7, r: 1.2 };
export const CONTROLLER_Z = 96;
export const CONTROLLER_H = 22;

export const GATE_COUNT = GATES.length;

const corners = ({ x, y, w, d }: Plan, z0: number, z1: number): Point3[] => {
  const out: Point3[] = [];
  for (const px of [x, x + w]) for (const py of [y, y + d]) for (const z of [z0, z1]) out.push([px, py, z]);
  return out;
};

function fit(points: Point3[]): Projection {
  const unit: Projection = { origin: [0, 0], scale: 1, azimuth: AZIMUTH };
  const flat = points.map((point) => iso(point, unit));
  const xs = flat.map(([x]) => x);
  const ys = flat.map(([, y]) => y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const up = Math.min(...ys);
  const down = Math.max(...ys);
  const scale = Math.min((WIDTH - PAD * 2) / (right - left), (HEIGHT - PAD * 2) / (down - up));
  return { origin: [WIDTH / 2 - ((left + right) / 2) * scale, HEIGHT / 2 - ((up + down) / 2) * scale], scale, azimuth: AZIMUTH };
}

export const P = fit([
  ...corners(BASE, -BASE_H - FOOT_H, 0),
  ...corners(BOARD, 0, BOARD_TOP + 3),
  [HOPPER[0] - CONE_R, HOPPER[1] - CONE_R, SPOUT_Z + SPOUT_H + CONE_H + 2],
  [HOPPER[0] + CONE_R, HOPPER[1] + CONE_R, SPOUT_Z + SPOUT_H + CONE_H + 2],
]);

export const at = (point: Point3): Flat => iso(point, P);
