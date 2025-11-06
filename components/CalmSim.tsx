"use client";

import SimulationColumn, { type SimulationState } from "./SimulationColumn";

interface CalmSimProps {
  state: SimulationState;
  badge?: string;
  footnote?: string;
}

export default function CalmSim({ state, badge, footnote }: CalmSimProps) {
  return (
    <SimulationColumn
      title="CALM"
      subtitle="Vector-by-vector - Compress - Predict - Decode"
      accentGradient="from-sky-500 via-indigo-500 to-violet-500"
      state={state}
      badge={badge ? <span>{badge}</span> : null}
      footnote={
        footnote ??
        "Chunks of meaning leap forward—fewer steps, faster progress."
      }
    />
  );
}