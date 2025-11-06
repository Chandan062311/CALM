"use client";

import SimulationColumn, {
  type SimulationState,
} from "./SimulationColumn";

interface ConventionalSimProps {
  state: SimulationState;
  badge?: string;
}

export default function ConventionalSim({ state, badge }: ConventionalSimProps) {
  return (
    <SimulationColumn
      title="Conventional LM"
      subtitle="Token-by-token - Thoughtful but plodding"
      accentGradient="from-orange-500 via-amber-500 to-orange-600"
      state={state}
      badge={badge ? <span>{badge}</span> : null}
      footnote="Feels deliberate—every token is a separate decision."
    />
  );
}