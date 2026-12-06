import React from 'react';
import { AlertTriangle, Check, Cpu, Loader2, Play, Radio, Sparkles } from 'lucide-react';
import type { VisionModelConfig } from '../types';

interface ModelSelectorGridProps {
  models: VisionModelConfig[];
  selectedModelIds: string[];
  onToggleModel: (modelId: string) => void;
  onRunBenchmark: () => void;
  canRun: boolean;
  running: boolean;
  questionCount: number;
  blockerMessage?: string;
  errorMessage?: string;
}

export const ModelSelectorGrid: React.FC<ModelSelectorGridProps> = ({
  models,
  selectedModelIds,
  onToggleModel,
  onRunBenchmark,
  canRun,
  running,
  questionCount,
  blockerMessage,
  errorMessage,
}) => {
  const liveModels = models.filter((m) => !m.isDemo);
  const demoModels = models.filter((m) => m.isDemo);
  const hasDemoSelected = selectedModelIds.some(
    (id) => models.find((m) => m.id === id)?.isDemo
  );

  const renderCard = (model: VisionModelConfig) => {
    const selected = selectedModelIds.includes(model.id);
    const disabled = !model.available;

    return (
      <button
        key={model.id}
        type="button"
        disabled={disabled}
        onClick={() => onToggleModel(model.id)}
        className={`group text-left rounded-xl border p-4 transition-all duration-150 flex flex-col justify-between gap-3 ${
          disabled
            ? 'border-slate-800/60 bg-[#090E1B] opacity-55 cursor-not-allowed'
            : selected
            ? model.isDemo
              ? 'border-amber-400/60 bg-amber-500/10 shadow-[0_0_24px_-8px_rgba(245,158,11,0.45)]'
              : 'border-indigo-500/70 bg-indigo-500/12 shadow-[0_0_24px_-8px_rgba(99,102,241,0.55)]'
            : 'border-slate-800/90 bg-[#090F1D] hover:border-slate-700 hover:bg-[#10182C]'
        }`}
      >
        <div className="space-y-2 w-full">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-100 leading-snug">
                {model.name}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                <span>{model.provider}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    !model.available
                      ? 'text-rose-400 font-medium'
                      : model.isDemo
                      ? 'text-amber-300 font-medium'
                      : 'text-emerald-400 font-medium'
                  }
                >
                  {!model.available
                    ? 'Unavailable'
                    : model.isDemo
                    ? 'Simulated Demo'
                    : 'Live API Ready'}
                </span>
              </div>
            </div>

            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                selected
                  ? model.isDemo
                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                    : 'border-indigo-400 bg-indigo-500 text-white'
                  : 'border-slate-700 bg-slate-900 text-transparent group-hover:border-slate-500'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">{model.description}</p>
        </div>

        {model.unavailableReason && (
          <div className="text-[11px] text-rose-400 pt-2 border-t border-slate-800/80 w-full">
            {model.unavailableReason}
          </div>
        )}
      </button>
    );
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Model Benchmarking Suite</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Every selected model evaluates the identical image and verified question set in
            parallel.
          </p>
        </div>
        <div className="text-xs font-mono text-cyan-300 tabular-nums">
          {selectedModelIds.length} Selected
        </div>
      </div>

      {/* Live API Models */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Radio className="h-3.5 w-3.5 text-emerald-400" />
          <span>Live Vision API Models</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {liveModels.map(renderCard)}
        </div>
      </div>

      {/* Simulated Demo Models */}
      {demoModels.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>Simulated Demo Models (Explicitly Marked Demo Result)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {demoModels.map(renderCard)}
          </div>
        </div>
      )}

      {hasDemoSelected && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong className="font-semibold text-amber-100">Demo Mode Selected:</strong>{' '}
            Simulated models produce synthetic comparison outputs for offline walkthroughs and are
            strictly separated from live AI metrics.
          </span>
        </div>
      )}

      {blockerMessage && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          {blockerMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {errorMessage}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
          <Cpu className="h-4 w-4 text-indigo-400" />
          <span>
            Benchmark payload: {questionCount} question{questionCount === 1 ? '' : 's'} ×{' '}
            {selectedModelIds.length} model{selectedModelIds.length === 1 ? '' : 's'}
          </span>
        </div>

        <button
          type="button"
          onClick={onRunBenchmark}
          disabled={!canRun}
          className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 hover:from-indigo-500 hover:to-violet-500 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0"
        >
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Benchmark ({selectedModelIds.length} Models)...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Run Benchmark
            </>
          )}
        </button>
      </div>
    </section>
  );
};
