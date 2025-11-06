"use client";

import type { ReactNode } from "react";

export type StepStatus = "queued" | "active" | "done";

export interface SimulationStep {
  id: string;
  title: string;
  detail: string;
  status: StepStatus;
}

export interface SimulationState {
  steps: SimulationStep[];
  output: string;
  elapsedMs: number;
  completedSteps: number;
  totalSteps: number;
  finished: boolean;
}

interface SimulationColumnProps {
  title: string;
  subtitle: string;
  accentGradient: string;
  state: SimulationState;
  badge?: ReactNode;
  footnote?: string;
}

const statusStyles: Record<StepStatus, string> = {
  queued: "border-slate-300 bg-white text-slate-500",
  active: "border-sky-500 bg-sky-50 text-sky-700 ring-2 ring-sky-200",
  done: "border-emerald-500 bg-emerald-50 text-emerald-700",
};

const statusDotStyles: Record<StepStatus, string> = {
  queued: "bg-slate-300",
  active: "bg-sky-500 animate-pulse",
  done: "bg-emerald-500",
};

export default function SimulationColumn({
  title,
  subtitle,
  accentGradient,
  state,
  badge,
  footnote,
}: SimulationColumnProps) {
  const progress = state.totalSteps
    ? Math.round((state.completedSteps / state.totalSteps) * 100)
    : 0;
  const activeStep = state.steps.find((step) => step.status === "active");

  return (
    <div className="flex h-full flex-col gap-6 rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-xl backdrop-blur">
      <div
        className={`rounded-2xl border border-white/40 bg-gradient-to-r ${accentGradient} p-6 text-white shadow-inner`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-semibold tracking-tight drop-shadow-sm">
              {title}
            </h3>
            <p className="text-sm text-white/80">{subtitle}</p>
          </div>
          {badge ? (
            <span className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white/90">
              {badge}
            </span>
          ) : null}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm sm:text-base">
          <div>
            <p className="text-white/80">Time</p>
            <p className="text-lg font-semibold">
              {state.elapsedMs ? (state.elapsedMs / 1000).toFixed(1) : "0.0"}s
            </p>
          </div>
          <div>
            <p className="text-white/80">Steps</p>
            <p className="text-lg font-semibold">
              {state.completedSteps}/{state.totalSteps}
            </p>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/30">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      </div>

      {activeStep ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-inner">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Live step
          </p>
          <p className="mt-1 font-semibold text-slate-900">{activeStep.title}</p>
          <p className="text-sm text-slate-600">{activeStep.detail}</p>
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Timeline
        </p>
        {state.steps.length ? (
          <ul className="flex flex-col gap-3">
            {state.steps.map((step, index) => (
              <li key={step.id} className="flex items-start gap-3">
                <span
                  aria-hidden
                  className={`mt-1 h-3 w-3 rounded-full ${statusDotStyles[step.status]}`}
                />
                <div
                  className={`flex-1 rounded-xl border px-4 py-3 text-sm shadow-sm transition-colors ${statusStyles[step.status]}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{step.title}</p>
                    <span className="text-xs text-slate-500">#{index + 1}</span>
                  </div>
                  <p className="mt-1 text-slate-600">{step.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500 shadow-sm">
            Timeline will appear here once the race begins.
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Generated Text
        </p>
        <p className="min-h-[3.5rem] whitespace-pre-wrap text-sm font-medium text-slate-900">
          {state.output || "Awaiting generation..."}
        </p>
        {state.finished ? (
          <p className="text-xs text-slate-500">
            Result: Generated in {state.totalSteps} steps | Time: {(state.elapsedMs / 1000).toFixed(1)}s
          </p>
        ) : null}
      </div>

      {footnote ? (
        <p className="text-sm text-slate-500">{footnote}</p>
      ) : null}
    </div>
  );
}
