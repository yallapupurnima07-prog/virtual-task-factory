import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  DifficultyLevel,
  ImageCategory,
  TestQuestion,
  VerificationMethod,
  VisualTaskType,
} from '../types';
import { useEvaluation } from '../context/EvaluationContext';
import { EvidenceImageCanvas } from './EvidenceImageCanvas';
import { InteractiveStepper } from './InteractiveStepper';
import { ModelSelectorGrid } from './ModelSelectorGrid';

const CATEGORY_CARDS: {
  id: ImageCategory;
  short: string;
  desc: string;
}[] = [
  { id: 'Supermarket and retail', short: 'Retail Shelves', desc: 'Product SKUs, counts & tags' },
  { id: 'Agriculture', short: 'Orchard & Crops', desc: 'Ripeness counts & field plots' },
  { id: 'Traffic and transportation', short: 'Roadway & Signs', desc: 'Vehicles, signals & limits' },
  { id: 'Industrial environments', short: 'Plant & Bays', desc: 'Gauges, voltage & pallets' },
  { id: 'Everyday objects', short: 'Workspace Desk', desc: 'Mugs, sticky notes & placement' },
  { id: 'Charts and diagrams', short: 'Data Charts', desc: 'Bar values, peaks & labels' },
];

const TASKS: VisualTaskType[] = [
  'Object counting',
  'Object identification',
  'Scene understanding',
  'Text recognition (OCR)',
  'Spatial reasoning',
];

const DIFFICULTIES: DifficultyLevel[] = ['Easy', 'Medium', 'Hard'];

const VERIFICATION_METHODS: { value: VerificationMethod; label: string }[] = [
  { value: 'normalized', label: 'Normalized Text' },
  { value: 'exact', label: 'Exact Match' },
  { value: 'numerical', label: 'Numerical' },
  { value: 'human_review', label: 'Human Review' },
];

function CategoryPreviewSvg({ category }: { category: ImageCategory }) {
  switch (category) {
    case 'Supermarket and retail':
      return (
        <svg viewBox="0 0 80 48" className="w-full h-11 rounded bg-[#070B14] border border-slate-800">
          <rect x="6" y="18" width="68" height="3" fill="#475569" />
          <rect x="6" y="38" width="68" height="3" fill="#475569" />
          <rect x="12" y="6" width="10" height="12" rx="1.5" fill="#ea580c" />
          <rect x="26" y="6" width="10" height="12" rx="1.5" fill="#16a34a" />
          <rect x="40" y="6" width="10" height="12" rx="1.5" fill="#2563eb" />
          <rect x="54" y="6" width="10" height="12" rx="1.5" fill="#dc2626" />
          <rect x="14" y="26" width="12" height="12" rx="1.5" fill="#2563eb" />
          <rect x="32" y="26" width="12" height="12" rx="1.5" fill="#ea580c" />
          <rect x="50" y="26" width="12" height="12" rx="1.5" fill="#16a34a" />
        </svg>
      );
    case 'Agriculture':
      return (
        <svg viewBox="0 0 80 48" className="w-full h-11 rounded bg-[#070B14] border border-slate-800">
          <rect x="0" y="28" width="80" height="20" fill="#064e3b" />
          <circle cx="24" cy="20" r="11" fill="#16a34a" />
          <circle cx="56" cy="20" r="11" fill="#15803d" />
          <circle cx="21" cy="18" r="2.2" fill="#ef4444" />
          <circle cx="27" cy="22" r="2.2" fill="#a3e635" />
          <circle cx="53" cy="17" r="2.2" fill="#ef4444" />
          <rect x="18" y="34" width="14" height="8" rx="1" fill="#b45309" />
          <rect x="48" y="34" width="14" height="8" rx="1" fill="#b45309" />
        </svg>
      );
    case 'Traffic and transportation':
      return (
        <svg viewBox="0 0 80 48" className="w-full h-11 rounded bg-[#070B14] border border-slate-800">
          <rect x="0" y="18" width="80" height="30" fill="#1e293b" />
          <line x1="0" y1="33" x2="80" y2="33" stroke="#facc15" strokeWidth="1.5" strokeDasharray="5 4" />
          <rect x="10" y="21" width="18" height="9" rx="2" fill="#dc2626" />
          <rect x="42" y="36" width="20" height="9" rx="2" fill="#3b82f6" />
          <rect x="64" y="4" width="8" height="14" rx="1.5" fill="#0f172a" stroke="#475569" />
          <circle cx="68" cy="8" r="1.5" fill="#ef4444" />
          <circle cx="68" cy="14" r="1.5" fill="#22c55e" />
        </svg>
      );
    case 'Industrial environments':
      return (
        <svg viewBox="0 0 80 48" className="w-full h-11 rounded bg-[#070B14] border border-slate-800">
          <rect x="8" y="6" width="20" height="9" rx="1" fill="#facc15" />
          <circle cx="22" cy="28" r="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
          <line x1="22" y1="28" x2="26" y2="23" stroke="#dc2626" strokeWidth="1.5" />
          <circle cx="44" cy="28" r="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
          <line x1="44" y1="28" x2="40" y2="23" stroke="#dc2626" strokeWidth="1.5" />
          <rect x="58" y="24" width="14" height="16" rx="1.5" fill="#d97706" />
        </svg>
      );
    case 'Everyday objects':
      return (
        <svg viewBox="0 0 80 48" className="w-full h-11 rounded bg-[#070B14] border border-slate-800">
          <rect x="0" y="22" width="80" height="26" fill="#334155" />
          <rect x="8" y="14" width="14" height="12" fill="#fef08a" />
          <rect x="32" y="14" width="12" height="14" rx="2" fill="#dc2626" />
          <rect x="52" y="14" width="12" height="14" rx="2" fill="#2563eb" />
          <rect x="34" y="31" width="20" height="12" rx="1.5" fill="#0f172a" />
        </svg>
      );
    case 'Charts and diagrams':
      return (
        <svg viewBox="0 0 80 48" className="w-full h-11 rounded bg-[#070B14] border border-slate-800">
          <line x1="10" y1="8" x2="10" y2="40" stroke="#475569" strokeWidth="1.5" />
          <line x1="10" y1="40" x2="72" y2="40" stroke="#475569" strokeWidth="1.5" />
          <rect x="16" y="24" width="10" height="16" rx="1" fill="#4f46e5" />
          <rect x="30" y="14" width="10" height="26" rx="1" fill="#22d3ee" />
          <rect x="44" y="20" width="10" height="20" rx="1" fill="#6366f1" />
          <rect x="58" y="10" width="10" height="30" rx="1" fill="#8b5cf6" />
        </svg>
      );
  }
}

export const EvaluationWorkflow: React.FC = () => {
  const {
    models,
    settings,
    activeGenerateDraft,
    updateDraft,
    generateSceneForDraft,
    ensureGenerateDraftInitialized,
    runDraftBenchmark,
    startNewDraft,
    openSession,
    isBenchmarkInFlight,
  } = useEvaluation();

  const [showAddCustom, setShowAddCustom] = useState(false);
  const [newPrompt, setNewPrompt] = useState('');
  const [newGroundTruth, setNewGroundTruth] = useState('');
  const [newTaskType, setNewTaskType] = useState<VisualTaskType>('Object identification');
  const [newDifficulty, setNewDifficulty] = useState<DifficultyLevel>('Medium');
  const [newMethod, setNewMethod] = useState<VerificationMethod>(settings.defaultVerificationMethod);

  const draft = activeGenerateDraft;
  const sessionTitle = draft.title;
  const imageDataUrl = draft.imageDataUrl;
  const category = draft.category;
  const primaryTask = draft.primaryTask;
  const difficulty = draft.difficulty;
  const sceneSummary = draft.sceneSummary;
  const questions = draft.questions;
  const activeQuestionId = draft.activeQuestionId;
  const selectedModelIds = draft.selectedModelIds;
  const running = draft.status === 'running_benchmark' || isBenchmarkInFlight(draft.id);
  const runError = draft.evalError;

  useEffect(() => {
    ensureGenerateDraftInitialized(draft.id);
  }, [draft.id, ensureGenerateDraftInitialized]);

  const handleGenerateScene = (
    nextCategory = category,
    nextTask = primaryTask,
    nextDiff = difficulty
  ) => {
    generateSceneForDraft(draft.id, nextCategory, nextTask, nextDiff);
  };

  const handleAddManualQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim() || !newGroundTruth.trim()) return;
    const item: TestQuestion = {
      id: `q-manual-${Date.now()}`,
      prompt: newPrompt.trim(),
      groundTruth: newGroundTruth.trim(),
      groundTruthConfirmed: true,
      groundTruthSource: 'user_verified',
      confidence: 'High',
      taskType: newTaskType,
      difficulty: newDifficulty,
      verificationMethod: newMethod,
      evidenceRegions: [],
    };
    updateDraft(
      draft.id,
      (prev) => ({
        ...prev,
        questions: [...prev.questions, item],
        activeQuestionId: item.id,
      }),
      { immediate: true }
    );
    setNewPrompt('');
    setNewGroundTruth('');
    setShowAddCustom(false);
  };

  const removeQuestion = (id: string) => {
    updateDraft(
      draft.id,
      (prev) => ({
        ...prev,
        questions: prev.questions.filter((q) => q.id !== id),
        activeQuestionId: prev.activeQuestionId === id ? null : prev.activeQuestionId,
      }),
      { immediate: true }
    );
  };

  const toggleModel = (modelId: string) => {
    updateDraft(
      draft.id,
      (prev) => ({
        ...prev,
        selectedModelIds: prev.selectedModelIds.includes(modelId)
          ? prev.selectedModelIds.filter((id) => id !== modelId)
          : [...prev.selectedModelIds, modelId],
      }),
      { immediate: true }
    );
  };

  const activeQuestion = questions.find((q) => q.id === activeQuestionId) ?? questions[0];
  const canRun =
    Boolean(imageDataUrl) &&
    questions.length > 0 &&
    selectedModelIds.length > 0 &&
    !running;

  const handleRunEvaluation = () => {
    if (!canRun) return;
    void runDraftBenchmark(draft.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-wide text-cyan-300">
            VISUAL INTELLIGENCE LAB · PROGRAMMATIC GENERATOR
          </p>
          <h1 className="text-2xl font-bold text-white mt-1">Generate a Test Automatically</h1>
          <p className="mt-1 text-sm text-slate-400">
            Synthesize controlled scenes with mathematically verified ground truth and pixel-exact
            evidence regions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {draft.completedSessionId && (
            <button
              type="button"
              onClick={() => openSession(draft.completedSessionId!)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
            >
              View Report
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={() => handleGenerateScene()}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate Scene
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => startNewDraft('generate', true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1424] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <PlusCircle className="h-3.5 w-3.5 text-cyan-300" />
            New Test Draft
          </button>
        </div>
      </div>

      <InteractiveStepper currentStage={running ? 5 : 4} isProcessing={running} />

      {draft.imageMissingOnRecover && !imageDataUrl && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
              Recovered Test Draft — Scene Image Missing
            </div>
            <p className="text-amber-200/90 leading-relaxed">
              Your saved configuration ({category} · {primaryTask} · {difficulty}) was recovered,
              but the cached image was cleared. Click Regenerate Scene to render a fresh scene.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGenerateScene()}
            className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            Generate Scene Now
          </button>
        </div>
      )}

      {/* Category Preview Cards + Task & Difficulty Controls */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 sm:p-6 space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">1. Select Visual Domain</h2>
            <span className="text-xs font-mono text-cyan-300">{category}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {CATEGORY_CARDS.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={running}
                  onClick={() => handleGenerateScene(cat.id, primaryTask, difficulty)}
                  className={`text-left rounded-xl border p-2.5 transition-all space-y-2 ${
                    selected
                      ? 'border-cyan-400/70 bg-cyan-500/10 shadow-[0_0_20px_-8px_rgba(34,211,238,0.5)]'
                      : 'border-slate-800/80 bg-[#090F1D] hover:border-slate-700'
                  }`}
                >
                  <CategoryPreviewSvg category={cat.id} />
                  <div>
                    <div className="text-xs font-semibold text-white truncate">{cat.short}</div>
                    <div className="text-[11px] text-slate-400 truncate">{cat.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2 border-t border-slate-800/80">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              2. Primary Visual Task
            </label>
            <select
              value={primaryTask}
              disabled={running}
              onChange={(e) => {
                const t = e.target.value as VisualTaskType;
                handleGenerateScene(category, t, difficulty);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs font-medium text-white focus:border-cyan-400 focus:outline-none"
            >
              {TASKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              3. Complexity Tier
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#080D1A] border border-slate-800 p-1">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={running}
                  onClick={() => handleGenerateScene(category, primaryTask, d)}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                    difficulty === d
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              disabled={running}
              onClick={() => handleGenerateScene()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-50 transition-all"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Generate Test
            </button>
          </div>
        </div>
      </section>

      {/* Scene Preview + Ground Truth Questions */}
      {imageDataUrl && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Generated Benchmark Scene</h2>
              {activeQuestion && (
                <span className="text-xs font-mono text-cyan-300">{activeQuestion.taskType}</span>
              )}
            </div>

            <EvidenceImageCanvas
              imageDataUrl={imageDataUrl}
              alt={sessionTitle || 'Programmatic test image'}
              regions={activeQuestion?.evidenceRegions ?? []}
              editable={false}
            />

            {sceneSummary && (
              <div className="rounded-lg border border-slate-800 bg-[#080D1A] px-3.5 py-2.5 text-xs text-slate-300">
                <span className="font-semibold text-cyan-300">Programmatic Metadata:</span>{' '}
                {sceneSummary}
              </div>
            )}
          </section>

          <section className="lg:col-span-6 rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Verified Ground-Truth Questions
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any question to highlight its exact evidence bounding boxes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCustom((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </button>
            </div>

            <div className="space-y-3">
              {questions.map((q, idx) => {
                const isActive = activeQuestion?.id === q.id;
                return (
                  <div
                    key={q.id}
                    onClick={() =>
                      updateDraft(draft.id, (prev) => ({
                        ...prev,
                        activeQuestionId: q.id,
                      }))
                    }
                    className={`rounded-xl border p-3.5 transition-all cursor-pointer space-y-2 ${
                      isActive
                        ? 'border-cyan-500/60 bg-[#10192E]'
                        : 'border-slate-800/90 bg-[#090F1D] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-400">
                        Q{idx + 1} · {q.taskType} · {q.difficulty}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                          {q.groundTruthSource === 'programmatic_metadata' ? (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {q.groundTruthSource === 'programmatic_metadata'
                            ? 'Programmatic Truth'
                            : 'User Confirmed'}
                        </span>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeQuestion(q.id);
                            }}
                            className="text-slate-500 hover:text-rose-400 p-0.5"
                            aria-label="Remove question"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm font-medium text-white">{q.prompt}</p>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400">Ground Truth:</span>
                      <span className="font-mono font-bold text-cyan-200 bg-[#070B14] border border-slate-800 px-2 py-0.5 rounded">
                        {q.groundTruth}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {showAddCustom && (
              <form
                onSubmit={handleAddManualQuestion}
                className="rounded-xl border border-slate-700 bg-[#080D1A] p-3.5 space-y-2.5"
              >
                <div className="text-xs font-semibold text-white">Append Custom Question</div>
                <input
                  type="text"
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Enter visual question"
                  className="w-full rounded-md border border-slate-700 bg-[#0D1424] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newGroundTruth}
                    onChange={(e) => setNewGroundTruth(e.target.value)}
                    placeholder="Verified answer"
                    className="rounded-md border border-slate-700 bg-[#0D1424] px-2.5 py-2 text-xs font-mono text-white"
                  />
                  <select
                    value={newTaskType}
                    onChange={(e) => setNewTaskType(e.target.value as VisualTaskType)}
                    className="rounded-md border border-slate-700 bg-[#0D1424] px-2 py-2 text-xs text-slate-200"
                  >
                    {TASKS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newMethod}
                    onChange={(e) => setNewMethod(e.target.value as VerificationMethod)}
                    className="rounded-md border border-slate-700 bg-[#0D1424] px-2 py-2 text-xs text-slate-200"
                  >
                    {VERIFICATION_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCustom(false)}
                    className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newPrompt.trim() || !newGroundTruth.trim()}
                    className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      <ModelSelectorGrid
        models={models}
        selectedModelIds={selectedModelIds}
        onToggleModel={toggleModel}
        onRunBenchmark={handleRunEvaluation}
        canRun={canRun}
        running={running}
        questionCount={questions.length}
        errorMessage={runError}
      />
    </div>
  );
};
