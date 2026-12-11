import * as React from "react";
import { Dots, Line, Solid, Wire } from "@/components/iso/react/draw";
import { BASE_ART, BOARD_ART, COLUMN_ART, CONTROLLER_ART, HOPPER_ART, JAR_ART, TRAY_ART } from "./geometry";
import { LeakBenchLive } from "./live";
import { GATES } from "./model";

const BASE = (
  <g key="base">
    <path className="iso-halo" d={BASE_ART.halo} />
    {BASE_ART.feet.map((parts, index) => (
      <g key={index}>
        {parts.map((paths, part) => (
          <Solid key={part} paths={paths} tone={part ? "mid" : "lo"} />
        ))}
      </g>
    ))}
    <Solid paths={BASE_ART.slab} tone="mid" />
    <Line d={BASE_ART.groove} tone="lo" />
    <Line d={BASE_ART.screwRings} tone="lo" />
    <Dots points={BASE_ART.screws} size={0.5} tone="mid" />
    <Solid paths={BASE_ART.label} tone="lo" crease="none" />
    <Line d={BASE_ART.labelLine} tone="faint" />
    <Line d={BASE_ART.labelRule} tone="lo" free />
    <Dots points={BASE_ART.labelScrews} size={0.45} tone="mid" />
    <Solid paths={BASE_ART.strip} tone="lo" crease="none" />
    <Line d={BASE_ART.ticks.minor} tone="lo" />
    <Line d={BASE_ART.ticks.major} tone="mid" />
  </g>
);

const BOARD = (
  <g key="board">
    <Solid paths={BOARD_ART.board} tone="mid" />
    <Dots points={BOARD_ART.holes} size={0.75} tone="lo" />
    <Solid paths={BOARD_ART.kick} tone="lo" />
    <Solid paths={BOARD_ART.cap} tone="mid" />
    <Dots points={BOARD_ART.capScrews} size={0.5} tone="mid" />
    {TRAY_ART.map((tray, k) => (
      <g key={k} className="lb-wire" data-gate={k}>
        <Wire from={tray.wire.from} via={tray.wire.via} to={tray.wire.to} tone="lo" size={1} />
      </g>
    ))}
    <Solid paths={CONTROLLER_ART.box} tone="mid" />
    <Line d={CONTROLLER_ART.lid} tone="faint" />
    <Line d={CONTROLLER_ART.vent} tone="lo" />
    <Dots points={CONTROLLER_ART.screws} size={0.45} tone="mid" />
    {CONTROLLER_ART.leds.map(([x, y], k) => (
      <circle key={k} className="lb-led" data-gate={k} cx={x} cy={y} r={1.5} />
    ))}
  </g>
);

const HOPPER = (
  <g key="hopper" className="lb-hopper">
    <Solid paths={HOPPER_ART.arm} tone="mid" />
    <Dots points={HOPPER_ART.armScrews} size={0.45} tone="mid" />
    <Solid paths={HOPPER_ART.spout} tone="mid" />
    <Line d={HOPPER_ART.spoutSeam} tone="faint" />
    <Solid paths={HOPPER_ART.cone} tone="hi" />
    <path className="lb-mouth" d={HOPPER_ART.mouth} />
    <Dots points={HOPPER_ART.heap} size={1.25} tone="hi" />
    <Line d={HOPPER_ART.mouth} tone="lo" />
    <Line d={HOPPER_ART.rim} tone="mid" />
  </g>
);

const TRAY_BACKS = TRAY_ART.map((tray, k) => (
  <g key={`tray-back-${k}`} data-gate={k}>
    {tray.brackets.map((paths, index) => (
      <Solid key={index} paths={paths} tone="lo" />
    ))}
    <Dots points={tray.bracketScrews} size={0.45} tone="mid" />
    <Solid paths={tray.solenoid} tone="mid" className="lb-solenoid" inner={<Line d={tray.solenoidBands} tone="faint" />} />
    <Dots points={tray.solenoidScrews} size={0.45} tone="mid" />
    <Solid paths={tray.floor} tone="mid" />
    <Line d={tray.floorLine} tone="faint" />
    {tray.back.map((paths, index) => (
      <Solid key={index} paths={paths} tone="mid" />
    ))}
  </g>
));

const PLUNGERS = TRAY_ART.map((tray, k) => (
  <g key={`plunger-${k}`}>
    <Solid paths={tray.plunger} tone="mid" />
    <Solid paths={tray.pad} tone="hi" className="lb-pad" />
  </g>
));

const LIPS = TRAY_ART.map((tray, k) => (
  <g key={`lip-${k}`} data-gate={k}>
    {tray.lip.map((paths, index) => (
      <Solid key={index} paths={paths} tone="mid" />
    ))}
    <Dots points={tray.lipScrews} size={0.45} tone="mid" />
  </g>
));

const COLUMNS = COLUMN_ART.map((col, k) => (
  <g key={`column-${k}`} className="lb-column" data-gate={k}>
    <path className="iso-halo lb-small-halo" d={col.plinth.fill} />
    <Solid paths={col.plinth} tone="lo" />
    <Solid paths={col.body} tone="mid" inner={<Line d={col.bodySeam} tone="faint" />} />
    <path className="lb-recess" d={col.window} />
    <path className="lb-recess-wall" d={col.recessLeft} />
    <path className="lb-fill" d={col.fill} />
    <Dots points={col.marbles} size={0.9} tone="hi" />
    <path className="lb-recess-top" d={col.recessBottom} />
    <Line d={col.level} tone="hi" className="lb-level" />
    <Line d={col.window} tone="mid" />
    <Line d={col.ticksMinor} tone="lo" />
    <Line d={col.ticksMajor} tone="mid" />
    <path className="lb-mouth" d={col.hole} />
    <Line d={col.hole} tone="lo" />
    <Line d={col.holeRim} tone="faint" />
    <Dots points={col.screws} size={0.45} tone="mid" />
  </g>
));

const JAR = (
  <g key="jar" className="lb-column lb-jar" data-gate={GATES.length}>
    <path className="iso-halo lb-small-halo" d={JAR_ART.foot.fill} />
    <Solid paths={JAR_ART.foot} tone="lo" />
    <Solid paths={JAR_ART.body} tone="hi" className="lb-jar-body" />
    <path className="lb-recess" d={JAR_ART.window} />
    <path className="lb-fill" d={JAR_ART.fill} />
    <Dots points={JAR_ART.marbles} size={0.9} tone="hi" />
    <Line d={JAR_ART.level} tone="hi" className="lb-level" />
    <Line d={JAR_ART.window} tone="mid" />
    <Line d={JAR_ART.ticksMinor} tone="lo" />
    <Line d={JAR_ART.ticksMajor} tone="mid" />
    <Solid paths={JAR_ART.band} tone="mid" />
    <Line d={JAR_ART.bandKnurl} tone="lo" />
    <path className="lb-mouth" d={JAR_ART.mouth} />
    <Line d={JAR_ART.mouth} tone="lo" />
    <Line d={JAR_ART.rim} tone="mid" />
  </g>
);

export function LeakBenchArt() {
  return (
    <LeakBenchLive
      base={BASE}
      board={BOARD}
      hopper={HOPPER}
      trayBacks={TRAY_BACKS}
      plungers={PLUNGERS}
      lips={LIPS}
      columns={COLUMNS}
      jar={JAR}
    />
  );
}
