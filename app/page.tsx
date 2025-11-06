"use client";

import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import CalmSim from "../components/CalmSim";
import ConventionalSim from "../components/ConventionalSim";
import type { SimulationState } from "../components/SimulationColumn";

const CHUNK_SIZE = 3;

type ColumnKey = "conventional" | "calm";

interface BlueprintAction {
  id: string;
  title: string;
  activeDetail: string;
  duration: number;
  apply?: (output: string) => string;
  completeDetail?: (output: string) => string;
}

interface SimulationBlueprint {
  steps: BlueprintAction[];
  initialOutput?: string;
  contextSummary?: string;
  tokenCount: number;
  chunkSize?: number;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const createEmptyState = (): SimulationState => ({
  steps: [],
  output: "",
  elapsedMs: 0,
  completedSteps: 0,
  totalSteps: 0,
  finished: false,
});

const createStateFromBlueprint = (blueprint: SimulationBlueprint): SimulationState => ({
  steps: blueprint.steps.map((step) => ({
    id: step.id,
    title: step.title,
    detail: step.activeDetail,
    status: "queued",
  })),
  output: blueprint.initialOutput ?? "",
  elapsedMs: 0,
  completedSteps: 0,
  totalSteps: blueprint.steps.length,
  finished: false,
});

const buildConventionalBlueprint = (tokens: string[]): SimulationBlueprint => {
  const steps: BlueprintAction[] = tokens.map((token, index) => {
    const duration = 850 + Math.min(index * 80, 250);
    return {
      id: `token-${index}`,
      title: `Step ${index + 1}`,
      activeDetail: `[Thinking] Next token: "${token}"`,
      duration,
      apply: (output) => (output ? `${output} ${token}` : token),
      completeDetail: () => `[Emitted] "${token}"`,
    };
  });

  return {
    steps,
    tokenCount: tokens.length,
  };
};

const buildCalmBlueprint = (
  tokens: string[],
  chunkSize: number,
): SimulationBlueprint => {
  if (!tokens.length) {
    return { steps: [], tokenCount: 0, chunkSize };
  }

  const chunks: string[] = [];
  for (let i = 0; i < tokens.length; i += chunkSize) {
    chunks.push(tokens.slice(i, i + chunkSize).join(" "));
  }

  const [primer, ...tail] = chunks;
  const steps: BlueprintAction[] = [];
  let stepCounter = 1;

  if (primer) {
    steps.push({
      id: `step-${stepCounter}`,
      title: `Step ${stepCounter} - Compress & Prime`,
      activeDetail: `[Step ${stepCounter}] Compressing primer "${primer}" -> Vector 1`,
      duration: 520,
      apply: (output) => (output ? output : primer),
      completeDetail: () => `Vector 1 primed | context emits "${primer}"`,
    });
    stepCounter += 1;
  }

  tail.forEach((chunk, idx) => {
    const vectorIndex = idx + 2;
    steps.push({
      id: `step-${stepCounter}`,
      title: `Step ${stepCounter} - Predict -> Decode`,
      activeDetail: `[Step ${stepCounter}] Predicting & decoding Vector ${vectorIndex} -> "${chunk}"`,
      duration: 680,
      apply: (output) => (output ? `${output} ${chunk}` : chunk),
      completeDetail: () => `Decoded Vector ${vectorIndex} | "${chunk}" added`,
    });
    stepCounter += 1;
  });

  steps.push({
    id: `step-${stepCounter}`,
    title: `Step ${stepCounter} - Look-ahead`,
    activeDetail: `[Step ${stepCounter}] Looking ahead -> Vector ${tail.length + 2} -> "..."`,
    duration: 420,
    completeDetail: () => `Decoder staged for Vector ${tail.length + 2}`,
  });

  return {
    steps,
    initialOutput: primer ?? "",
    contextSummary: primer ?? "",
    tokenCount: tokens.length,
    chunkSize,
  };
};

type StateSetter = Dispatch<SetStateAction<SimulationState>>;

export default function Home() {
  const [prompt, setPrompt] = useState(
    "The quick brown fox jumps over the lazy dog",
  );
  const [isPreparing, setIsPreparing] = useState(false);
  const [isRacing, setIsRacing] = useState(false);
  const [raceError, setRaceError] = useState<string | null>(null);
  const [generationText, setGenerationText] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [conventionalState, setConventionalState] = useState<SimulationState>(
    () => createEmptyState(),
  );
  const [calmState, setCalmState] = useState<SimulationState>(
    () => createEmptyState(),
  );
  const [winner, setWinner] = useState<ColumnKey | null>(null);
  const [advantageMs, setAdvantageMs] = useState<number | null>(null);
  const [calmContext, setCalmContext] = useState<string | null>(null);
  const raceIdRef = useRef(0);

  const runBlueprint = async (
    blueprint: SimulationBlueprint,
    setState: StateSetter,
    raceId: number,
  ) => {
    if (!blueprint.steps.length) {
      setState((prev) => ({ ...prev, finished: true, elapsedMs: 0 }));
      return { elapsedMs: 0, output: blueprint.initialOutput ?? "" };
    }

    let output = blueprint.initialOutput ?? "";
    const start = performance.now();

    for (let index = 0; index < blueprint.steps.length; index += 1) {
      if (raceIdRef.current !== raceId) {
        return null;
      }

      const action = blueprint.steps[index];

      setState((prev) => ({
        ...prev,
        steps: prev.steps.map((step, idx) => {
          if (idx === index) {
            return { ...step, status: "active", detail: action.activeDetail };
          }
          if (idx < index) {
            return { ...step, status: "done" };
          }
          return step;
        }),
      }));

      await wait(action.duration);

      if (raceIdRef.current !== raceId) {
        return null;
      }

      const newOutput = action.apply ? action.apply(output) : output;
      const elapsedNow = performance.now() - start;

      setState((prev) => ({
        ...prev,
        steps: prev.steps.map((step, idx) => {
          if (idx === index) {
            const detail = action.completeDetail
              ? action.completeDetail(newOutput)
              : action.activeDetail;
            return { ...step, status: "done", detail };
          }
          if (idx < index) {
            return { ...step, status: "done" };
          }
          return step;
        }),
        output: newOutput,
        completedSteps: index + 1,
        elapsedMs: elapsedNow,
      }));

      output = newOutput;
    }

    const finalElapsed = performance.now() - start;

    setState((prev) => ({
      ...prev,
      elapsedMs: finalElapsed,
      finished: true,
    }));

    return { elapsedMs: finalElapsed, output };
  };

  const handleRace = async () => {
    if (isPreparing || isRacing) {
      return;
    }

    const trimmed = prompt.trim();
    if (!trimmed) {
      setRaceError("Please provide a prompt to simulate.");
      return;
    }

    setRaceError(null);
    setIsPreparing(true);

    let generation = "";
    try {
      const response = await fetch("/api/generate-sim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const message =
          typeof payload?.error === "string"
            ? payload.error
            : "Generation request failed. Please try again.";
        setRaceError(message);
        setIsPreparing(false);
        return;
      }

      const payload = (await response.json()) as { generation?: string };
      generation = (payload.generation ?? "").trim();
      if (!generation) {
        setRaceError("The model returned an empty completion.");
        setIsPreparing(false);
        return;
      }
    } catch (error) {
      console.error("Failed to fetch generation", error);
      setRaceError("Failed to contact the model. Please try again.");
      setIsPreparing(false);
      return;
    }

    const tokens = generation.split(/\s+/).filter(Boolean);
    if (!tokens.length) {
      setRaceError("The model response could not be tokenized.");
      setIsPreparing(false);
      return;
    }

    setGenerationText(generation);
    setLastPrompt(trimmed);

    const conventionalBlueprint = buildConventionalBlueprint(tokens);
    const calmBlueprint = buildCalmBlueprint(tokens, CHUNK_SIZE);

    setConventionalState(createStateFromBlueprint(conventionalBlueprint));
    setCalmState(createStateFromBlueprint(calmBlueprint));
    setCalmContext(calmBlueprint.contextSummary ?? null);
    setWinner(null);
    setAdvantageMs(null);

    const raceId = raceIdRef.current + 1;
    raceIdRef.current = raceId;

    setIsRacing(true);
    setIsPreparing(false);

    Promise.all([
      runBlueprint(conventionalBlueprint, setConventionalState, raceId),
      runBlueprint(calmBlueprint, setCalmState, raceId),
    ]).then(([conventionalResult, calmResult]) => {
      if (raceIdRef.current !== raceId) {
        return;
      }

      setIsRacing(false);

      if (!conventionalResult || !calmResult) {
        return;
      }

      const { elapsedMs: conventionalMs } = conventionalResult;
      const { elapsedMs: calmMs } = calmResult;

      if (conventionalMs === calmMs) {
        setWinner(null);
        setAdvantageMs(0);
        return;
      }

      const winnerColumn = calmMs < conventionalMs ? "calm" : "conventional";
      setWinner(winnerColumn);
      setAdvantageMs(conventionalMs - calmMs);
    });
  };

  const resetRace = () => {
    raceIdRef.current += 1;
    setIsPreparing(false);
    setIsRacing(false);
    setRaceError(null);
    setWinner(null);
    setAdvantageMs(null);
    setCalmContext(null);
    setGenerationText(null);
    setLastPrompt(null);
    setConventionalState(createEmptyState());
    setCalmState(createEmptyState());
  };

  const stepsKnown =
    conventionalState.totalSteps > 0 && calmState.totalSteps > 0;

  const stepGap = stepsKnown
    ? conventionalState.totalSteps - calmState.totalSteps
    : 0;

  const compressionRatio = stepsKnown
    ? conventionalState.totalSteps / Math.max(calmState.totalSteps, 1)
    : null;

  const timeAdvantageLabel = (() => {
    if (advantageMs === null) {
      if (isPreparing) {
        return "Summoning model...";
      }
      if (isRacing) {
        return "Calculating...";
      }
      return generationText ? "Awaiting finish" : "Awaiting race";
    }
    if (advantageMs === 0) {
      return "Neck and neck";
    }
    const seconds = Math.abs(advantageMs) / 1000;
    const faster = advantageMs > 0 ? "faster" : "slower";
    return `${seconds.toFixed(1)}s ${faster}`;
  })();

  const columnBadge = (column: ColumnKey) => {
    if (isPreparing) {
      return "Priming";
    }
    if (isRacing) {
      return "Racing";
    }
    if (!conventionalState.totalSteps && !calmState.totalSteps) {
      return "Ready";
    }
    if (winner === column) {
      return "Winner";
    }
    if (winner === null) {
      return "Finished";
    }
    return "Runner-up";
  };

  const stepReductionLabel = (() => {
    if (!stepsKnown) {
      if (isPreparing) {
        return "Summoning model...";
      }
      if (isRacing) {
        return "Calculating...";
      }
      return generationText ? "Awaiting finish" : "Awaiting race";
    }
    if (stepGap === 0) {
      return "No change";
    }
    return `${Math.abs(stepGap)} fewer steps`;
  })();

  const compressionSummary = (() => {
    if (!stepsKnown || compressionRatio === null) {
      if (isPreparing) {
        return "Summoning model...";
      }
      if (isRacing) {
        return "Calculating...";
      }
      return generationText ? "Awaiting finish" : "Awaiting race";
    }
    if (Math.abs(compressionRatio - 1) < 0.05) {
      return "Same iterations";
    }
    const label = compressionRatio > 1 ? "fewer iterations" : "more iterations";
    return `${compressionRatio.toFixed(1)}× ${label}`;
  })();

  const calmFootnote = calmContext
    ? `Primed context: "${calmContext}" | K=${CHUNK_SIZE}`
    : undefined;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 py-16 text-slate-200">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <header className="relative overflow-hidden text-center">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div
              className="animate-pulse absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-sky-500/30 blur-3xl"
              style={{ animationDuration: "12s" }}
            />
            <div
              className="animate-pulse absolute -left-12 top-16 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl"
              style={{ animationDuration: "15s", animationDelay: "3s" }}
            />
            <div
              className="animate-pulse absolute right-0 top-24 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl"
              style={{ animationDuration: "18s", animationDelay: "6s" }}
            />
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky-200 animate-pulse">
            chandan_ai_labs presents
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            CALM Turbo Sprint
          </h1>
          <p className="mt-4 text-base text-slate-300 sm:text-lg">
            Watch CALM leap across text in chunky vectors while a conventional model marches token by token. Same idea, wildly different velocity.
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.35em] text-sky-200">
            A product of chandan_ai_labs
          </p>
        </header>

        <section className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur">
          <label className="text-sm font-semibold uppercase tracking-widest text-slate-300">
            Prompt
          </label>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center">
            <input
              type="text"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              className="flex-1 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-base text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              placeholder="Enter a prompt to race"
              disabled={isPreparing || isRacing}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void handleRace()}
                disabled={isPreparing || isRacing}
                className="rounded-2xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/40 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPreparing
                  ? "Summoning DeepSeek..."
                  : isRacing
                    ? "Racing..."
                    : "Race!"}
              </button>
              {(isPreparing || isRacing || generationText) && (
                <button
                  type="button"
                  onClick={resetRace}
                  disabled={isPreparing}
                  className="rounded-2xl border border-white/20 px-5 py-3 text-sm font-semibold text-white/80 transition hover:border-sky-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
          {raceError ? (
            <p className="mt-3 text-sm text-rose-300">{raceError}</p>
          ) : null}

          <div className="mt-8 grid gap-6 rounded-3xl border border-white/10 bg-black/30 p-6 shadow-inner sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 shadow-sm transition duration-500 hover:-translate-y-1 hover:border-sky-400/80">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Time advantage (CALM)
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">{timeAdvantageLabel}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 shadow-sm transition duration-500 hover:-translate-y-1 hover:border-sky-400/80">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Step reduction
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {stepReductionLabel}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 shadow-sm transition duration-500 hover:-translate-y-1 hover:border-sky-400/80">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Compression factor
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {compressionSummary}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 shadow-sm transition duration-500 hover:-translate-y-1 hover:border-emerald-400/80 sm:col-span-2 lg:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                DeepSeek output
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {generationText
                  ? generationText
                  : isPreparing
                    ? "Waiting for the model to respond..."
                    : "Awaiting race"}
              </p>
              {lastPrompt ? (
                <p className="mt-3 text-xs text-slate-500">
                  Prompt: {lastPrompt}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-8 grid gap-5 text-left sm:grid-cols-2 lg:grid-cols-3">
            <div className="group rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg transition duration-500 hover:-translate-y-1 hover:border-sky-400/80">
              <h3 className="text-lg font-semibold text-white transition duration-500 group-hover:text-sky-200">
                Compress, Predict, Decode
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                CALM bundles three tokens at a time (K = {CHUNK_SIZE}) so every decode step releases a full phrase, not a single word.
              </p>
            </div>
            <div className="group rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg transition duration-500 hover:-translate-y-1 hover:border-violet-400/80">
              <h3 className="text-lg font-semibold text-white transition duration-500 group-hover:text-violet-200">
                DeepSeek powered
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                Each race starts with a fresh completion from the DeepSeek model on OpenRouter, so the simulation stays grounded in live LLM output.
              </p>
            </div>
            <div className="group rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg transition duration-500 hover:-translate-y-1 hover:border-emerald-400/80">
              <h3 className="text-lg font-semibold text-white transition duration-500 group-hover:text-emerald-200">
                Crafted by chandan_ai_labs
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                Built to make the CALM paper feel tactile: dashboards, timelines, and the finishing tape all in one immersive sprint.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-12 grid gap-8 md:grid-cols-2">
          <ConventionalSim
            state={conventionalState}
            badge={columnBadge("conventional")}
          />
          <CalmSim
            state={calmState}
            badge={columnBadge("calm")}
            footnote={calmFootnote}
          />
        </section>

        <section className="mt-12 rounded-3xl border border-white/10 bg-white/5 p-8 text-sm text-slate-300 shadow-2xl backdrop-blur">
          <h2 className="text-lg font-semibold text-white">Narrate the breakthrough</h2>
          <p className="mt-2">
            LLMs normally think token-by-token. CALM thinks in chunks of vectors. This simulator keeps the science intact and turns Figure 1 of the paper into a tactile race.
          </p>
          <p className="mt-2">
            Hook for your post: LLMs are slow because they reason word-by-word. CALM lets them reason idea-by-idea. Watch it finish three times faster by decoding vectors instead of tokens.
          </p>
        </section>
      </div>
    </div>
  );
}
