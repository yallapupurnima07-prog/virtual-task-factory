import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  EyeOff,
  ImagePlus,
  Loader2,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { EvidenceImageCanvas } from './EvidenceImageCanvas';
import { InteractiveStepper } from './InteractiveStepper';
import { ModelSelectorGrid } from './ModelSelectorGrid';

const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const PREPARATION_STEPS = [
  { id: 1, title: 'Analyzing image', detail: 'Detecting objects, text, counts, and spatial layout' },
  { id: 2, title: 'Generating questions', detail: 'Building balanced visual tasks from scene inventory' },
  { id: 3, title: 'Establishing reference answers', detail: 'Drafting candidate answers with visual evidence' },
  { id: 4, title: 'Verifying answers', detail: 'Running independent blind cross-verification' },
  { id: 5, title: 'Preparing benchmark', detail: 'Locking verified ground truth and evidence regions' },
];

export const UploadPipelineWorkflow: React.FC = () => {
  const {
    models,
    geminiConfigured,
    activeUploadDraft,
    updateDraft,
    setUploadedImageForDraft,
    reattachImageToRecoveredDraft,
    startAutomatedPipeline,
    runDraftBenchmark,
    startNewDraft,
    openSession,
    isPipelineInFlight,
    isBenchmarkInFlight,
  } = useEvaluation();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadError, setUploadError] = useState('');
  const [showInventoryDetails, setShowInventoryDetails] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const draft = activeUploadDraft;
  const sessionTitle = draft.title;
  const imageDataUrl = draft.imageDataUrl;
  const prepStage = draft.prepStage;
  const pipelineError = draft.pipelineError;
  const inventory = draft.inventory;
  const questions = draft.questions;
  const activeQuestionId = draft.activeQuestionId;
  const selectedModelIds = draft.selectedModelIds;
  const runningEval =
    draft.status === 'running_benchmark' || isBenchmarkInFlight(draft.id);
  const evalError = draft.evalError;
  const pipelineActive =
    (prepStage >= 1 && prepStage <= 5) || isPipelineInFlight(draft.id);

  const handleFileSelected = (file: File) => {
    setUploadError('');
    if (!ALLOWED_FILE_TYPES.includes(file.type.toLowerCase())) {
      setUploadError('Invalid file type. Please upload a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image exceeds 10 MB size limit. Please choose a smaller image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setUploadError('Could not read the selected image file.');
        return;
      }
      const normalizedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const nextTitle = baseName ? `Auto Benchmark: ${baseName}` : 'Automated Image Benchmark';

      if (draft.imageMissingOnRecover && draft.questions.length > 0) {
        reattachImageToRecoveredDraft(draft.id, result, normalizedMime, false);
      } else {
        setUploadedImageForDraft(draft.id, result, normalizedMime, nextTitle);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApproveAnswer = (questionId: string, chosenAnswer: string) => {
    updateDraft(
      draft.id,
      (prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                groundTruth: chosenAnswer.trim(),
                groundTruthConfirmed: true,
                groundTruthSource: 'human_confirmed',
                flaggedForReview: false,
                confidence: 'High',
                excluded: false,
                verificationNote: `Human-confirmed answer ("${chosenAnswer.trim()}").`,
              }
            : q
        ),
      }),
      { immediate: true }
    );
    setEditingId(null);
  };

  const handleToggleExclude = (questionId: string) => {
    updateDraft(
      draft.id,
      (prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === questionId ? { ...q, excluded: !q.excluded } : q
        ),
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

  const activeQuestions = questions.filter((q) => !q.excluded);
  const flaggedUnconfirmed = activeQuestions.filter(
    (q) => !q.groundTruthConfirmed || q.groundTruthSource === 'ai_proposed'
  );
  const verifiedCount = activeQuestions.filter(
    (q) => q.groundTruthSource === 'independently_verified'
  ).length;
  const humanConfirmedCount = activeQuestions.filter(
    (q) => q.groundTruthSource === 'human_confirmed'
  ).length;

  const canRunEvaluation =
    Boolean(imageDataUrl) &&
    prepStage === 6 &&
    activeQuestions.length > 0 &&
    flaggedUnconfirmed.length === 0 &&
    selectedModelIds.length > 0 &&
    !runningEval &&
    !pipelineActive;

  const handleRunEvaluation = () => {
    if (!canRunEvaluation) return;
    void runDraftBenchmark(draft.id);
  };

  // Map internal prep stage + runningEval to the 6-step Lab Stepper
  const labStep = runningEval
    ? 5
    : prepStage === 6
    ? 5
    : prepStage === 4 || prepStage === 5
    ? 4
    : prepStage === 2 || prepStage === 3
    ? 3
    : prepStage === 1
    ? 2
    : 1;

  const isLabProcessing = pipelineActive || runningEval;
  const activeQuestion =
    questions.find((q) => q.id === activeQuestionId) ?? activeQuestions[0] ?? questions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-wide text-cyan-300">
            VISUAL INTELLIGENCE LAB · AUTOMATED UPLOAD TRACK
          </p>
          <h1 className="text-2xl font-bold text-white mt-1">
            Upload My Image
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Upload an image once—scene parsing, question generation, and independent verification
            execute automatically.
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
          {imageDataUrl && !isLabProcessing && (
            <button
              type="button"
              onClick={() => void startAutomatedPipeline(draft.id, { force: true })}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0D1424] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-500/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5 text-cyan-300" />
              Re-run Pipeline
            </button>
          )}
          {(imageDataUrl || draft.imageMissingOnRecover || questions.length > 0) &&
            !isLabProcessing && (
              <button
                type="button"
                onClick={() => startNewDraft('upload', true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1424] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="h-3.5 w-3.5 text-cyan-300" />
                New Evaluation
              </button>
            )}
        </div>
      </div>

      <InteractiveStepper currentStage={labStep} isProcessing={isLabProcessing} />

      {!geminiConfigured && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-3.5 text-xs text-amber-200">
          <span className="font-semibold text-amber-100">Server Vision API Not Configured:</span>{' '}
          Automatic scene analysis and independent blind verification require{' '}
          <code className="font-mono bg-amber-500/20 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>{' '}
          in Settings &gt; Secrets. Use Generate Test for programmatic benchmarks without a live
          key.
        </div>
      )}

      {draft.imageMissingOnRecover && !imageDataUrl && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
              Saved Evaluation Recovered — Image Re-upload Needed
            </div>
            <p className="text-amber-200/90 leading-relaxed">
              Your saved session metadata
              {draft.title ? ` ("${draft.title}")` : ''}
              {questions.length > 0 ? ` and ${questions.length} generated question(s)` : ''} were
              recovered, but the cached image is no longer in local browser storage. Re-upload the
              image below to restore your benchmark without losing your questions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => startNewDraft('upload', true)}
            className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
          >
            Start Fresh Instead
          </button>
        </div>
      )}

      {/* Upload Dropzone */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 sm:p-6 space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelected(file);
            e.target.value = '';
          }}
          className="hidden"
        />

        {!imageDataUrl ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileSelected(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-700 bg-[#080D1A] workstation-grid hover:border-cyan-400/70 hover:bg-[#0C1428] transition-all px-6 py-16 text-center group"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300 group-hover:scale-105 transition-transform">
              <ImagePlus className="h-7 w-7" />
            </div>
            <p className="mt-4 text-base font-semibold text-white">
              {draft.imageMissingOnRecover
                ? 'Re-upload your image to restore this evaluation'
                : 'Drop an image here or click to upload'}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              Supports JPG, JPEG, PNG, and WEBP (max 10 MB) · Automated 5-stage analysis begins
              immediately
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="auto-session-title"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Benchmark Session Title
              </label>
              <input
                id="auto-session-title"
                type="text"
                value={sessionTitle}
                onChange={(e) =>
                  updateDraft(draft.id, (prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm font-medium text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={isLabProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#080D1A] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ImagePlus className="h-3.5 w-3.5 text-cyan-300" />
              Replace Image
            </button>
          </div>
        )}

        {uploadError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {uploadError}
          </div>
        )}
      </section>

      {/* Live 5-Stage Backend Processing Status */}
      {imageDataUrl && (prepStage >= 1 || pipelineError) && (
        <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Automated Preparation Pipeline
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {prepStage === 6
                  ? 'All five backend verification stages completed.'
                  : pipelineError
                  ? 'Pipeline stopped due to a server error.'
                  : 'Running live vision parsing and independent blind verification...'}
              </p>
            </div>
            {prepStage === 6 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Verified &amp; Ready
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {PREPARATION_STEPS.map((st) => {
              const isDone = prepStage > st.id;
              const isActive = prepStage === st.id;
              return (
                <div
                  key={st.id}
                  className={`rounded-lg border p-3 transition-all ${
                    isDone
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : isActive
                      ? 'border-indigo-500/60 bg-indigo-500/15'
                      : 'border-slate-800 bg-[#080D1A] opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                      0{st.id}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : isActive ? (
                      <Loader2 className="h-4 w-4 text-cyan-300 animate-spin" />
                    ) : (
                      <span className="h-3 w-3 rounded-full border border-slate-700" />
                    )}
                  </div>
                  <div className="mt-2 text-xs font-semibold text-white">{st.title}</div>
                  <p className="mt-1 text-[11px] text-slate-400 leading-snug">{st.detail}</p>
                </div>
              );
            })}
          </div>

          {pipelineError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span>{pipelineError}</span>
              <button
                type="button"
                disabled={pipelineActive}
                onClick={() => void startAutomatedPipeline(draft.id, { force: true })}
                className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Pipeline
              </button>
            </div>
          )}
        </section>
      )}

      {/* Main Workspace: Image + Scene Inventory + Verified Questions + Model Benchmarking */}
      {prepStage === 6 && imageDataUrl && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Large Image Preview & Scene Inventory */}
            <div className="lg:col-span-5 space-y-5">
              <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    Image &amp; Localized Evidence
                  </h2>
                  {activeQuestion && (
                    <span className="text-xs font-mono text-cyan-300">
                      {activeQuestion.taskType}
                    </span>
                  )}
                </div>

                <EvidenceImageCanvas
                  imageDataUrl={imageDataUrl}
                  alt={sessionTitle || 'Uploaded evaluation image'}
                  regions={activeQuestion?.evidenceRegions ?? []}
                  editable={false}
                />
              </section>

              {inventory && (
                <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowInventoryDetails((v) => !v)}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Detected Scene Inventory
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{inventory.sceneSummary}</p>
                    </div>
                    {showInventoryDetails ? (
                      <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs tabular-nums">
                    <div className="rounded-lg bg-[#080D1A] border border-slate-800/80 p-2.5">
                      <div className="text-slate-400">Objects</div>
                      <div className="text-lg font-bold text-white font-mono">
                        {inventory.objects.length}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#080D1A] border border-slate-800/80 p-2.5">
                      <div className="text-slate-400">Text Regions</div>
                      <div className="text-lg font-bold text-white font-mono">
                        {inventory.visibleText.length}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#080D1A] border border-slate-800/80 p-2.5">
                      <div className="text-slate-400">Spatial Links</div>
                      <div className="text-lg font-bold text-white font-mono">
                        {inventory.spatialRelations.length}
                      </div>
                    </div>
                  </div>

                  {showInventoryDetails && (
                    <div className="space-y-3 pt-2 text-xs">
                      {inventory.objects.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-medium text-slate-300">Objects Detected</div>
                          <div className="text-slate-400 leading-relaxed">
                            {inventory.objects
                              .map((o) => `${o.label} (${o.count}, ${o.certainty})`)
                              .join(' · ')}
                          </div>
                        </div>
                      )}
                      {inventory.visibleText.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-medium text-slate-300">Visible Text (OCR)</div>
                          <div className="text-cyan-300/90 font-mono leading-relaxed">
                            {inventory.visibleText
                              .map((t) => `"${t.text}" (${t.legibility})`)
                              .join(' · ')}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right: Generated Questions & Verification Preview */}
            <section className="lg:col-span-7 rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3.5">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Generated Questions &amp; Verification Status
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {verifiedCount} Independently Verified · {humanConfirmedCount} Human Confirmed ·{' '}
                    {flaggedUnconfirmed.length} Flagged for Review
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {questions.map((q, idx) => {
                  const isActive = activeQuestion?.id === q.id;
                  const isVerified = q.groundTruthSource === 'independently_verified';
                  const isHuman = q.groundTruthSource === 'human_confirmed';
                  const isFlagged = q.groundTruthSource === 'ai_proposed' && !q.excluded;

                  return (
                    <div
                      key={q.id}
                      onClick={() =>
                        updateDraft(draft.id, (prev) => ({
                          ...prev,
                          activeQuestionId: q.id,
                        }))
                      }
                      className={`rounded-xl border p-4 transition-all cursor-pointer space-y-3 ${
                        q.excluded
                          ? 'border-slate-800/60 bg-[#080D1A] opacity-50'
                          : isActive
                          ? 'border-cyan-500/60 bg-[#10192E]'
                          : 'border-slate-800/90 bg-[#090F1D] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="text-slate-400 font-mono">
                          Q{idx + 1} · {q.taskType} · {q.difficulty} · {q.confidence ?? 'Medium'}{' '}
                          Confidence
                        </div>

                        <div>
                          {q.excluded ? (
                            <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                              <EyeOff className="h-3.5 w-3.5" />
                              Excluded
                            </span>
                          ) : isVerified ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Independently Verified
                            </span>
                          ) : isHuman ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-indigo-300">
                              <UserCheck className="h-3.5 w-3.5" />
                              Human Confirmed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Flagged · AI-Proposed
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-sm font-semibold text-white leading-snug">{q.prompt}</p>

                      {!q.excluded && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="rounded-lg bg-[#070B14] border border-slate-800 px-3 py-2">
                              <span className="text-slate-400">
                                {isFlagged ? 'Candidate Answer' : 'Verified Ground Truth'}
                              </span>
                              <div className="mt-0.5 font-mono font-semibold text-cyan-200">
                                {q.groundTruth || '—'}
                              </div>
                            </div>

                            <div className="rounded-lg bg-[#070B14] border border-slate-800 px-3 py-2">
                              <span className="text-slate-400">Blind Verifier Observation</span>
                              <div className="mt-0.5 font-mono text-slate-200">
                                {q.blindVerifierAnswer || 'Unavailable'}
                              </div>
                            </div>
                          </div>

                          {q.supportingEvidence && (
                            <p className="text-xs text-slate-300">
                              <span className="font-medium text-slate-200">Evidence:</span>{' '}
                              {q.supportingEvidence}
                            </p>
                          )}

                          {q.verificationNote && (
                            <p
                              className={`text-xs ${
                                isFlagged ? 'text-amber-300 font-medium' : 'text-slate-400'
                              }`}
                            >
                              {q.verificationNote}
                            </p>
                          )}
                        </>
                      )}

                      <div
                        className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingId === q.id ? (
                          <div className="flex flex-1 items-center gap-2">
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="flex-1 rounded-md border border-slate-700 bg-[#070B14] px-2.5 py-1.5 text-xs font-mono text-white"
                              placeholder="Enter confirmed answer"
                            />
                            <button
                              type="button"
                              disabled={!editValue.trim()}
                              onClick={() => handleApproveAnswer(q.id, editValue)}
                              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            {isFlagged && (
                              <>
                                <button
                                  type="button"
                                  disabled={!q.groundTruth.trim()}
                                  onClick={() => handleApproveAnswer(q.id, q.groundTruth)}
                                  className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                                >
                                  <Check className="h-3 w-3" />
                                  Approve Candidate
                                </button>
                                {q.blindVerifierAnswer &&
                                  q.blindVerifierAnswer.trim() !== q.groundTruth.trim() && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleApproveAnswer(q.id, q.blindVerifierAnswer || '')
                                      }
                                      className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                                    >
                                      Use Verifier Answer
                                    </button>
                                  )}
                              </>
                            )}
                            {!q.excluded && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(q.id);
                                  setEditValue(q.groundTruth);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070B14] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
                              >
                                <Edit3 className="h-3 w-3" />
                                Edit
                              </button>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleExclude(q.id)}
                          className="text-xs font-medium text-slate-400 hover:text-white"
                        >
                          {q.excluded ? 'Include Question' : 'Exclude'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <ModelSelectorGrid
            models={models}
            selectedModelIds={selectedModelIds}
            onToggleModel={toggleModel}
            onRunBenchmark={handleRunEvaluation}
            canRun={canRunEvaluation}
            running={runningEval}
            questionCount={activeQuestions.length}
            blockerMessage={
              flaggedUnconfirmed.length > 0
                ? `${flaggedUnconfirmed.length} flagged question(s) still require 1-click human confirmation or exclusion before running the benchmark.`
                : undefined
            }
            errorMessage={evalError}
          />
        </motion.div>
      )}
    </div>
  );
};
