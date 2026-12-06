import React from 'react';
import { Check, Loader2 } from 'lucide-react';

export const LAB_STAGES = [
  { id: 1, title: 'Image Input' },
  { id: 2, title: 'Scene Analysis' },
  { id: 3, title: 'Question Generation' },
  { id: 4, title: 'Ground Truth Verification' },
  { id: 5, title: 'Model Benchmarking' },
  { id: 6, title: 'Results' },
] as const;

interface InteractiveStepperProps {
  currentStage: number; // 1..6
  isProcessing?: boolean;
  onStageClick?: (stageId: number) => void;
}

export const InteractiveStepper: React.FC<InteractiveStepperProps> = ({
  currentStage,
  isProcessing = false,
  onStageClick,
}) => {
  return (
    <nav
      aria-label="Evaluation Pipeline Progress"
      className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-3 sm:p-4"
    >
      <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {LAB_STAGES.map((stage) => {
          const isCompleted = currentStage > stage.id;
          const isCurrent = currentStage === stage.id;
          const isClickable = Boolean(onStageClick && (isCompleted || isCurrent));

          return (
            <li key={stage.id}>
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onStageClick?.(stage.id)}
                className={`w-full text-left rounded-lg border px-3 py-2.5 transition-all duration-150 flex items-center gap-2.5 ${
                  isCompleted
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15'
                    : isCurrent
                    ? 'border-indigo-500/60 bg-indigo-500/15 text-white shadow-[0_0_20px_-6px_rgba(99,102,241,0.5)]'
                    : 'border-slate-800/80 bg-[#090F1D] text-slate-500 cursor-default'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-mono font-semibold tabular-nums ${
                    isCompleted
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : isCurrent
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isCurrent && isProcessing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    stage.id
                  )}
                </span>
                <span className="text-xs font-medium leading-tight truncate">{stage.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
