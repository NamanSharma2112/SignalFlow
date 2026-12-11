"use client";

import * as React from "react";
import { cameraOf, depthOf, translateAlong } from "@/components/iso/iso-kit";
import { IsoFigure } from "@/components/iso/react/draw";
import { useInView, useLoop, useReadout, useStillness } from "@/components/iso/react/live";
import { GATES, makeRouter, pct, per100, readoutOf, spokenOf, CONVERTED } from "./model";
import {
  BALL_R,
  CHANNEL_Y,
  COL_H,
  COL_Y,
  HEIGHT,
  HOPPER,
  JAR,
  JAR_H,
  JAR_R,
  P,
  SPOUT_Z,
  TRAY_Z,
  WIDTH,
  at,
  gateX,
  trayEnd,
  trayX,
} from "./view";

const GRAVITY = 520;
const ROLL = 64;
const SPAWN_EVERY = 0.34;
const POOL = 36;
const TOUR_EVERY = 3.4;
const IDLE_BACK = 5;
const KICK_TIME = 0.26;
const STOPS = GATES.length + 1;

type Mode = "fall" | "roll" | "kick" | "jar";
interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tray: number;
  mode: Mode;
  /** Which tray layer it is drawn in (0..3), 4 for the jar layer, 5 for flight. */
  slot: number;
  node: SVGGElement;
}

const BALL_SCREEN_R = BALL_R * cameraOf(P).k;

/** Column draw order: by depth, far to near (the jar sits between them). */
const COLUMN_ORDER = [...GATES.map((_, k) => k), GATES.length].sort((a, b) => {
  const da = a < GATES.length ? depthOf([gateX(a), COL_Y + 10, 0], P) : depthOf([JAR[0], JAR[1], 0], P);
  const db = b < GATES.length ? depthOf([gateX(b), COL_Y + 10, 0], P) : depthOf([JAR[0], JAR[1], 0], P);
  return da - db;
});

interface Props {
  base: React.ReactNode;
  board: React.ReactNode;
  hopper: React.ReactNode;
  trayBacks: React.ReactNode[];
  plungers: React.ReactNode[];
  lips: React.ReactNode[];
  columns: React.ReactNode[];
  jar: React.ReactNode;
}

export function LeakBenchLive({ base, board, hopper, trayBacks, plungers, lips, columns, jar }: Props) {
  const { anchor, say } = useReadout<HTMLDivElement>();
  const svgWrap = React.useRef<HTMLDivElement | null>(null);
  const layers = React.useRef<(SVGGElement | null)[]>([]);
  const plungerRefs = React.useRef<(SVGGElement | null)[]>([]);
  const inView = useInView(svgWrap);
  const calm = useStillness();
  const [selected, setSelected] = React.useState(1);
  const touched = React.useRef(-Infinity);

  const sim = React.useRef({
    t: 0,
    spawn: 0,
    tour: 0,
    balls: [] as Ball[],
    free: [] as SVGGElement[],
    kicks: GATES.map(() => -1),
    route: makeRouter(),
  });

  // Paint the selection: lit parts and data-on flags, written without re-rendering the art.
  React.useEffect(() => {
    const node = anchor.current;
    if (!node) return;
    node.querySelectorAll<SVGElement>("[data-gate]").forEach((el) => {
      if (Number(el.dataset.gate) === selected) el.dataset.on = "";
      else delete el.dataset.on;
    });
    node.querySelectorAll<SVGGElement>(".lb-pad, .lb-jar-body").forEach((el) => {
      const gate = Number(el.closest<SVGElement>("[data-gate]")?.dataset.gate ?? el.closest<SVGElement>(".lb-plunger")?.dataset.gate);
      if (gate === selected) el.dataset.lit = "";
      else delete el.dataset.lit;
    });
    say(readoutOf(selected));
  }, [selected, say]);

  const pick = React.useCallback((index: number) => {
    touched.current = performance.now() / 1000;
    setSelected(((index % STOPS) + STOPS) % STOPS);
  }, []);

  // Build the marble pool once.
  React.useEffect(() => {
    const flight = layers.current[5];
    if (!flight) return;
    const ns = "http://www.w3.org/2000/svg";
    const s = sim.current;
    for (let i = 0; i < POOL; i++) {
      const g = document.createElementNS(ns, "g");
      g.setAttribute("class", "lb-ball");
      g.style.display = "none";
      const body = document.createElementNS(ns, "circle");
      body.setAttribute("class", "lb-ball-body");
      body.setAttribute("r", BALL_SCREEN_R.toFixed(2));
      const shine = document.createElementNS(ns, "circle");
      shine.setAttribute("class", "lb-ball-shine");
      shine.setAttribute("r", (BALL_SCREEN_R * 0.32).toFixed(2));
      shine.setAttribute("cx", (-BALL_SCREEN_R * 0.32).toFixed(2));
      shine.setAttribute("cy", (-BALL_SCREEN_R * 0.36).toFixed(2));
      g.append(body, shine);
      flight.append(g);
      s.free.push(g);
    }
    return () => {
      s.balls = [];
      s.free = [];
    };
  }, []);

  const place = (ball: Ball, slot: number) => {
    if (ball.slot !== slot) {
      ball.slot = slot;
      layers.current[slot]?.append(ball.node);
    }
    const [sx, sy] = at([ball.x, ball.y, ball.z]);
    ball.node.setAttribute("transform", `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
  };

  const retire = (s: typeof sim.current, index: number) => {
    const [ball] = s.balls.splice(index, 1);
    ball.node.style.display = "none";
    s.free.push(ball.node);
  };

  const flash = (gate: number) => {
    const el = anchor.current?.querySelector<SVGGElement>(`.lb-column[data-gate="${gate}"]`);
    if (!el) return;
    el.dataset.flash = "";
    window.setTimeout(() => delete el.dataset.flash, 180);
  };

  const running = inView && !calm;

  useLoop((dt) => {
    const s = sim.current;
    s.t += dt;

    // Idle tour across the gates.
    if (performance.now() / 1000 - touched.current > IDLE_BACK) {
      s.tour += dt;
      if (s.tour >= TOUR_EVERY) {
        s.tour = 0;
        setSelected((value) => (value + 1) % STOPS);
      }
    } else s.tour = 0;

    // Spawn a marble under the hopper spout.
    s.spawn += dt;
    if (s.spawn >= SPAWN_EVERY && s.free.length) {
      s.spawn = 0;
      const node = s.free.pop()!;
      node.style.display = "";
      const ball: Ball = { x: HOPPER[0], y: CHANNEL_Y, z: SPOUT_Z - BALL_R + 1, vx: 0, vy: 0, vz: 0, tray: 0, mode: "fall", slot: -1, node };
      s.balls.push(ball);
      place(ball, 0);
    }

    for (let i = s.balls.length - 1; i >= 0; i--) {
      const b = s.balls[i];
      if (b.mode === "roll") {
        const before = b.x;
        b.x += b.vx * dt;
        const gx = gateX(b.tray);
        if (before < gx && b.x >= gx) {
          if (!s.route(b.tray)) {
            // Kick it over the notch into the drop column below.
            const holeX = gx - 1;
            const holeY = COL_Y + 10;
            const lift = 34;
            const dz = b.z - (COL_H + BALL_R * 0.6);
            const t = (lift + Math.sqrt(lift * lift + 2 * GRAVITY * dz)) / GRAVITY;
            b.x = gx;
            b.vx = (holeX - gx) / t;
            b.vy = (holeY - b.y) / t;
            b.vz = lift;
            b.mode = "kick";
            s.kicks[b.tray] = s.t;
            place(b, 5);
            continue;
          }
        }
        if (b.x >= trayEnd(b.tray)) {
          b.mode = b.tray === GATES.length - 1 ? "jar" : "fall";
          if (b.mode === "fall") b.tray += 1;
        }
        place(b, b.mode === "jar" ? 4 : b.tray);
      } else if (b.mode === "fall" || b.mode === "jar") {
        b.vz -= GRAVITY * dt;
        b.z += b.vz * dt;
        b.x += b.vx * dt;
        if (b.mode === "fall") {
          const floor = TRAY_Z[b.tray] + BALL_R;
          if (b.z <= floor && b.x >= trayX(b.tray) - 2) {
            b.z = floor;
            b.vz = 0;
            b.vx = ROLL;
            b.mode = "roll";
          }
          place(b, b.tray);
        } else {
          if (b.z <= JAR_H + BALL_R * 0.4 || Math.hypot(b.x - JAR[0], b.y - JAR[1]) > JAR_R * 3) {
            flash(GATES.length);
            retire(s, i);
            continue;
          }
          place(b, 4);
        }
      } else if (b.mode === "kick") {
        b.vz -= GRAVITY * dt;
        b.z += b.vz * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.vz < 0 && b.z <= COL_H + BALL_R * 0.6) {
          flash(b.tray);
          retire(s, i);
          continue;
        }
        place(b, 5);
      }
    }

    // Kicker plungers: out and back.
    s.kicks.forEach((at0, k) => {
      const el = plungerRefs.current[k];
      if (!el) return;
      const age = at0 < 0 ? 1 : (s.t - at0) / KICK_TIME;
      const out = age >= 1 ? 0 : Math.sin(Math.min(1, age) * Math.PI) * 4.5;
      el.setAttribute("transform", out ? translateAlong(P, [0, out, 0]) : "");
    });
    return true;
  }, running);

  // Under reduced motion the tour still steps, without marbles.
  React.useEffect(() => {
    if (!calm) return;
    const id = window.setInterval(() => {
      if (performance.now() / 1000 - touched.current > IDLE_BACK) setSelected((v) => (v + 1) % STOPS);
    }, TOUR_EVERY * 1000);
    return () => window.clearInterval(id);
  }, [calm]);

  const onPointerOver = (event: React.PointerEvent) => {
    const gate = (event.target as Element).closest<SVGElement>("[data-gate]")?.dataset.gate;
    if (gate !== undefined) pick(Number(gate));
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") pick(selected + 1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") pick(selected - 1);
    else if (event.key === "Home") pick(0);
    else if (event.key === "End") pick(STOPS - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={anchor}
      className="lb"
      role="slider"
      tabIndex={0}
      aria-label="Funnel leak bench: choose a gate"
      aria-valuemin={1}
      aria-valuemax={STOPS}
      aria-valuenow={selected + 1}
      aria-valuetext={spokenOf(selected)}
      onKeyDown={onKey}
      onPointerOver={onPointerOver}
      onPointerDown={() => (touched.current = performance.now() / 1000)}
    >
      <div ref={svgWrap}>
        <IsoFigure width={WIDTH} height={HEIGHT} label="A marble-run test bench: marbles fall from a funnel hopper onto four stepped trays. At each tray a gate kicks some marbles into a measuring column in front; the rest roll on. The column heights are the share of visitors lost at each funnel stage.">
          {base}
          {board}
          {hopper}
          {trayBacks.map((back, k) => (
            <React.Fragment key={`tray-${k}`}>
              {back}
              <g ref={(n) => void (plungerRefs.current[k] = n)} className="lb-plunger" data-gate={k}>
                {plungers[k]}
              </g>
              <g ref={(n) => void (layers.current[k] = n)} />
              {lips[k]}
            </React.Fragment>
          ))}
          {COLUMN_ORDER.map((k) =>
            k === GATES.length ? (
              <React.Fragment key="jar">
                {jar}
                <g ref={(n) => void (layers.current[4] = n)} />
              </React.Fragment>
            ) : (
              <React.Fragment key={`col-${k}`}>{columns[k]}</React.Fragment>
            ),
          )}
          <g ref={(n) => void (layers.current[5] = n)} />
        </IsoFigure>
      </div>
      <div className="lb-gates" role="group" aria-label="Funnel gates">
        {GATES.map((gate, k) => (
          <button key={gate.to} type="button" data-on={selected === k ? "" : undefined} onClick={() => pick(k)} onFocus={() => pick(k)} tabIndex={-1}>
            <span className="lb-gate-name">
              {gate.from} → {gate.to}
            </span>
            <span className="lb-gate-num">
              {pct(gate.drop)} drop · {per100(gate.lost)}/100 lost
            </span>
          </button>
        ))}
        <button type="button" data-on={selected === GATES.length ? "" : undefined} onClick={() => pick(GATES.length)} tabIndex={-1}>
          <span className="lb-gate-name">Converted</span>
          <span className="lb-gate-num">{per100(CONVERTED)}/100 buy</span>
        </button>
      </div>
    </div>
  );
}

