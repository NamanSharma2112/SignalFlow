import { Plate } from "@/components/iso/react/draw";
import { LeakBenchArt } from "./art";
import { BIGGEST, CONVERTED, GATES, LATE, LATE_LOST, pct, per100, readoutOf } from "./model";
import "@/components/iso/iso.css";
import "./leak-bench.css";

export function LeakBenchFigure() {
  return (
    <div className="iso sf-iso">
    <Plate
      fig="Fig 1"
      title="The leak bench"
      hint="Hover a gate · ← →"
      readout={readoutOf(1)}
      keys={[
        { mark: "raised", label: "A gate: kicks the visitors who leave into its column" },
        { mark: "lit", label: "The gate you are reading" },
        { mark: "flat", label: "Column height: visitors lost per 100 who entered" },
      ]}
      caption={
        <>
          The sample e-commerce funnel as a marble run. 100 visitors fall from the hopper; at each gate the share that
          continues rolls on and the rest are kicked into a column, so the columns always add up to 100.{" "}
          {LATE.map((g) => g.to).join(" and ")} drop {LATE.map((g) => pct(g.drop)).join(" and ")} of the people who reach them,
          yet lose only {per100(LATE_LOST)} of every 100 between them: {BIGGEST.to.toLowerCase()} has already let{" "}
          {per100(BIGGEST.lost)} go. A drop rate matters only as much as the traffic that reaches it. {per100(CONVERTED)} of 100 buy.
          {" "}
          <span className="sr-only">
            Gates: {GATES.map((g) => `${g.from} to ${g.to}, ${pct(g.drop)} drop, ${per100(g.lost)} lost`).join("; ")}.
          </span>
        </>
      }
    >
      <LeakBenchArt />
    </Plate>
    </div>
  );
}
