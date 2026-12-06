import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  Cpu,
  FlaskConical,
  History,
  ImagePlus,
  Layers,
  PieChart,
  Play,
  PlusCircle,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  EvaluationDraft,
  EvaluationDraftMode,
  EvaluationSession,
  NavRoute,
  VisionModelConfig,
  VisualTaskType,
} from '../types';
import { getDraftStageLabel } from '../context/EvaluationContext';
import { computeGlobalMetrics, computeSessionMetrics } from '../utils/analytics';

interface DashboardViewProps {
  sessions: EvaluationSession[];
  unfinishedDrafts: EvaluationDraft[];
  models: VisionModelConfig[];
  geminiConfigured: boolean;
  onNavigate: (route: NavRoute) => void;
  onOpenSession: (sessionId: string) => void;
  onResumeDraft: (draftId: string) => void;
  onDiscardDraft: (draftId: string) => void;
  onStartNewDraft: (mode: EvaluationDraftMode) => void;
}

const TASK_COLORS: Record<VisualTaskType, { stroke: string; bar: string; dot: string }> = {
  'Object counting': {
    stroke: '#38bdf8',
    bar: 'from-sky-400 to-blue-500',
    dot: 'bg-sky-400',
  },
  'Text recognition (OCR)': {
    stroke: '#818cf8',
    bar: 'from-indigo-400 to-violet-500',
    dot: 'bg-indigo-400',
  },
  'Object identification': {
    stroke: '#a78bfa',
    bar: 'from-violet-400 to-purple-500',
    dot: 'bg-violet-400',
  },
  'Spatial reasoning': {
    stroke: '#2dd4bf',
    bar: 'from-teal-400 to-cyan-500',
    dot: 'bg-teal-400',
  },
  'Scene understanding': {
    stroke: '#60a5fa',
    bar: 'from-blue-400 to-indigo-500',
    dot: 'bg-blue-400',
  },
};

const PIPELINE_STEPS = [
  {
    id: '01',
    title: 'Visual Intake',
    detail: 'Upload real-world photography or generate controlled scenes with known metadata.',
    route: 'upload-image' as NavRoute,
  },
  {
    id: '02',
    title: 'Scene & Task Decomposition',
    detail: 'Extract object counts, OCR glyphs, spatial relations, and localized coordinates.',
    route: 'upload-image' as NavRoute,
  },
  {
    id: '03',
    title: 'Independent Verification',
    detail: 'Blind cross-check prevents any tested model from grading its own output.',
    route: 'generate-test' as NavRoute,
  },
  {
    id: '04',
    title: 'Arena Benchmarking',
    detail: 'Dispatch identical prompts across models and inspect verified error taxonomies.',
    route: 'compare-models' as NavRoute,
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  sessions,
  unfinishedDrafts,
  models,
  geminiConfigured,
  onNavigate,
  onOpenSession,
  onResumeDraft,
  onDiscardDraft,
  onStartNewDraft,
}) => {
  const stats = useMemo(() => computeGlobalMetrics(sessions), [sessions]);

  const [chartMetric, setChartMetric] = useState<'accuracy' | 'latency' | 'volume'>('accuracy');
  const [hoveredModelId, setHoveredModelId] = useState<string | null>(null);
  const [tableFilter, setTableFilter] = useState<'all' | 'live' | 'demo'>('all');
  const [activePipelineIdx, setActivePipelineIdx] = useState(0);

  const recentActivity = useMemo(() => sessions.slice(0, 5), [sessions]);

  const filteredSessions = useMemo(() => {
    return sessions
      .filter((s) => {
        if (tableFilter === 'live') return !s.isDemoSession;
        if (tableFilter === 'demo') return s.isDemoSession;
        return true;
      })
      .slice(0, 8);
  }, [sessions, tableFilter]);

  const maxModelLatency = Math.max(1, ...stats.modelPerformance.map((m) => m.avgLatencyMs));
  const maxModelVolume = Math.max(1, ...stats.modelPerformance.map((m) => m.total));

  const inspectedModel =
    stats.modelPerformance.find((m) => m.modelId === hoveredModelId) ??
    stats.modelPerformance[0] ??
    null;

  // Build SVG donut segments for Visual Task Distribution
  const donutSegments = useMemo(() => {
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    const activeTotal = stats.totalTaskQuestions;

    return stats.taskDistribution.map((item) => {
      const fraction = activeTotal > 0 ? item.questionCount / activeTotal : 0;
      const dash = fraction * circumference;
      const seg = {
        ...item,
        dash,
        gap: Math.max(0, circumference - dash),
        offset,
        circumference,
      };
      offset += dash;
      return seg;
    });
  }, [stats.taskDistribution, stats.totalTaskQuestions]);

  return (
    <div className="space-y-6">
      {/* 1. Futuristic Dark Navy Hero Section with Purple & Electric-Blue Gradients */}
      <section className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-[#060B1A] via-[#0B122B] to-[#17113A] p-6 sm:p-8 lg:p-10 workstation-grid shadow-[0_24px_80px_-24px_rgba(37,99,235,0.28)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-20 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 right-10 h-96 w-96 rounded-full bg-purple-600/20 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2.5">
              <p className="text-xs font-mono tracking-wider text-sky-300 uppercase">
                Visual Task Factory · Test. Compare. Verify. Understand AI Vision.
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                How well can AI actually see?
              </h1>
            </div>

            <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
              An independent benchmarking workstation for multimodal vision models. Evaluate object
              counting, OCR precision, spatial reasoning, and scene comprehension against verified
              ground truth—with localized visual evidence on every verdict.
            </p>

            {/* Primary & Secondary Interactive Actions */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('upload-image')}
                className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(79,70,229,0.75)] hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
              >
                <ImagePlus className="h-4 w-4" />
                Upload Your Image
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('generate-test')}
                className="inline-flex items-center gap-2.5 rounded-xl border border-sky-400/40 bg-sky-500/10 px-5 py-3 text-sm font-semibold text-sky-200 hover:bg-sky-500/18 hover:border-sky-300/70 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
              >
                <FlaskConical className="h-4 w-4 text-sky-300" />
                Generate AI Vision Test
              </button>
            </div>
          </div>

          {/* Right Interactive Vision Verification Console */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-700/70 bg-[#070C1B]/90 backdrop-blur-sm p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-semibold text-white">
                  <ScanEye className="h-4 w-4 text-sky-400" />
                  Verification Architecture
                </span>
                <span className="font-mono text-purple-300">Ground-Truth Protocol</span>
              </div>

              {/* Clean interactive target reticle */}
              <div className="relative rounded-lg border border-slate-800 bg-[#040814] p-3 overflow-hidden">
                <svg
                  viewBox="0 0 360 92"
                  className="w-full h-20 block"
                  role="img"
                  aria-label="Visual verification pipeline schematic"
                >
                  <defs>
                    <linearGradient id="vtfLineGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                  </defs>
                  <line
                    x1="36"
                    y1="46"
                    x2="324"
                    y2="46"
                    stroke="url(#vtfLineGrad)"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    opacity="0.65"
                  />
                  {PIPELINE_STEPS.map((st, idx) => {
                    const cx = 36 + idx * 96;
                    const active = activePipelineIdx === idx;
                    return (
                      <g
                        key={st.id}
                        className="cursor-pointer"
                        onClick={() => setActivePipelineIdx(idx)}
                      >
                        <circle
                          cx={cx}
                          cy="46"
                          r={active ? 20 : 16}
                          fill={active ? 'rgba(79,70,229,0.28)' : 'rgba(15,23,42,0.9)'}
                          stroke={active ? '#38bdf8' : '#334155'}
                          strokeWidth={active ? '2' : '1.5'}
                        />
                        <text
                          x={cx}
                          y="50"
                          textAnchor="middle"
                          fill={active ? '#ffffff' : '#94a3b8'}
                          fontSize="11"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          {st.id}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {PIPELINE_STEPS.map((st, idx) => {
                  const active = activePipelineIdx === idx;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onMouseEnter={() => setActivePipelineIdx(idx)}
                      onClick={() => onNavigate(st.route)}
                      className={`text-left rounded-lg border px-3 py-2 transition-all ${
                        active
                          ? 'border-sky-400/60 bg-indigo-500/15 text-white'
                          : 'border-slate-800/80 bg-[#0B1224] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] text-sky-300">{st.id}</span>
                        <ArrowUpRight className="h-3 w-3 opacity-60" />
                      </div>
                      <div className="mt-0.5 text-xs font-semibold truncate">{st.title}</div>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-2.5">
                {PIPELINE_STEPS[activePipelineIdx]?.detail}
              </p>
            </div>
          </div>
        </div>
      </section>

      {!geminiConfigured && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-3.5 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="font-semibold text-amber-100">Server API Key Notice:</span>{' '}
            Configure{' '}
            <code className="font-mono bg-amber-500/20 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>{' '}
            in Settings &gt; Secrets for live model inference, or run programmatic tests in Demo
            Simulator mode.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="font-semibold text-amber-100 underline underline-offset-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Environment Settings
          </button>
        </div>
      )}

      {/* Resume Evaluation Panel (In-progress drafts + quick actions to open completed or start fresh) */}
      {(unfinishedDrafts.length > 0 || sessions.length > 0) && (
        <section
          aria-label="Resume Evaluation"
          className="rounded-2xl border border-indigo-500/25 bg-[#0B1222] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Play className="h-4 w-4 text-cyan-400" />
                <h2 className="text-base font-semibold text-white">Resume Evaluation</h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {unfinishedDrafts.length > 0
                  ? 'Pick up your saved evaluation progress where you left off, open a completed report, or start a new session.'
                  : 'Reopen your latest completed evaluation report or start a fresh evaluation without clearing history.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onStartNewDraft('upload')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20 transition-colors whitespace-nowrap"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                New Upload Evaluation
              </button>
              <button
                type="button"
                onClick={() => onStartNewDraft('generate')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070C18] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 transition-colors whitespace-nowrap"
              >
                <FlaskConical className="h-3.5 w-3.5 text-cyan-300" />
                New Generated Test
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {unfinishedDrafts.map((draft) => {
              const stageLabel = getDraftStageLabel(draft);
              const qCount = draft.questions.filter((q) => !q.excluded).length;
              return (
                <div
                  key={draft.id}
                  className="rounded-xl border border-slate-800/90 bg-[#070C18] p-4 flex items-center justify-between gap-3.5 hover:border-cyan-500/45 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {draft.imageDataUrl ? (
                      <img
                        src={draft.imageDataUrl}
                        alt={draft.title || 'Saved evaluation draft'}
                        className="h-12 w-16 rounded-lg border border-slate-700 object-cover bg-slate-900 shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-16 rounded-lg border border-slate-800 bg-[#0D1424] flex items-center justify-center text-indigo-400 shrink-0">
                        {draft.mode === 'upload' ? (
                          <ImagePlus className="h-5 w-5" />
                        ) : (
                          <FlaskConical className="h-5 w-5" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono text-cyan-300">
                          {draft.mode === 'upload' ? 'Upload Draft' : 'Generated Draft'}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={`font-medium ${
                            draft.status === 'error'
                              ? 'text-amber-300'
                              : draft.status === 'ready'
                              ? 'text-emerald-400'
                              : 'text-sky-300'
                          }`}
                        >
                          {stageLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-white truncate">
                        {draft.title ||
                          (draft.mode === 'upload'
                            ? 'Untitled Upload Evaluation'
                            : `${draft.category} Test`)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {qCount} question{qCount === 1 ? '' : 's'} ·{' '}
                        {draft.selectedModelIds.length} model
                        {draft.selectedModelIds.length === 1 ? '' : 's'} · Updated{' '}
                        {new Date(draft.updatedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResumeDraft(draft.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
                    >
                      Continue
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDiscardDraft(draft.id)}
                      title="Discard draft"
                      aria-label={`Discard ${draft.title || 'draft'}`}
                      className="rounded-lg border border-slate-800 bg-[#0B1222] p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {sessions[0] && (
              <div className="rounded-xl border border-slate-800/90 bg-[#070C18] p-4 flex items-center justify-between gap-3.5 hover:border-emerald-500/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={sessions[0].imageDataUrl}
                    alt={sessions[0].title}
                    referrerPolicy="no-referrer"
                    className="h-12 w-16 rounded-lg border border-slate-700 object-cover bg-slate-900 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-mono text-emerald-400">Latest Completed</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">{sessions[0].category}</span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-white truncate">
                      {sessions[0].title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      {sessions[0].evaluations.length} questions ·{' '}
                      {computeSessionMetrics(sessions[0]).overallAccuracyPct}% verified accuracy
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenSession(sessions[0].id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
                >
                  Open Report
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Visually Rich Metric Cards (100% Real Application Data) */}
      <section aria-label="Command Center Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, delay: 0 }}
          className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0E162B] to-[#0A1020] p-5 hover:border-blue-500/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Total Evaluations</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-white tabular-nums font-display">
            {stats.totalEvaluations}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {stats.totalEvaluations === 0
              ? 'No evaluation sessions recorded yet'
              : 'Saved multi-model evaluation sessions'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, delay: 0.04 }}
          className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0E162B] to-[#0A1020] p-5 hover:border-sky-500/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Images Analyzed</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
              <ImagePlus className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-white tabular-nums font-display">
            {stats.imagesTested}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {stats.imagesTested === 0
              ? 'Upload an image or generate a scene'
              : `${stats.totalTaskQuestions} visual questions evaluated`}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, delay: 0.08 }}
          className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0E162B] to-[#0A1020] p-5 hover:border-purple-500/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Models Tested</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400">
              <Cpu className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-white tabular-nums font-display">
            {stats.modelsEvaluated}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {stats.modelsEvaluated === 0
              ? `${models.filter((m) => !m.isDemo && m.available).length} live vision models ready`
              : 'Distinct vision configurations benchmarked'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, delay: 0.12 }}
          className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0E162B] to-[#0A1020] p-5 hover:border-emerald-500/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Verified Accuracy</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <p className="text-3xl font-bold text-white tabular-nums font-display">
              {stats.averageAccuracyPct !== null ? `${stats.averageAccuracyPct}%` : '—'}
            </p>
            {stats.averageAccuracyPct !== null && (
              <span className="text-[11px] font-mono text-emerald-400">
                {stats.includesOnlyDemo ? 'Demo Only' : 'Ground Truth'}
              </span>
            )}
          </div>
          {stats.averageAccuracyPct !== null ? (
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                style={{ width: `${Math.max(4, stats.averageAccuracyPct)}%` }}
              />
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-400">
              Calculated from verified evaluations
            </p>
          )}
        </motion.div>
      </section>

      {/* 3. Interactive Model Performance Comparison Chart + Visual Task Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Model Comparison Chart */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-800/90 bg-[#0B1222] p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-sky-400" />
                <h2 className="text-base font-semibold text-white">
                  Model Performance Comparison
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {stats.modelPerformance.length > 0
                  ? 'Live aggregate metrics across all saved evaluation sessions.'
                  : 'Run an evaluation to populate live cross-model comparison charts.'}
              </p>
            </div>

            {stats.modelPerformance.length > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070B16] p-1 self-start sm:self-auto">
                {(
                  [
                    { id: 'accuracy', label: 'Accuracy' },
                    { id: 'latency', label: 'Latency' },
                    { id: 'volume', label: 'Responses' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartMetric(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      chartMetric === tab.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {stats.modelPerformance.length > 0 ? (
            <div className="space-y-4">
              {/* Interactive Chart Bars */}
              <div className="space-y-3">
                {stats.modelPerformance.map((m, idx) => {
                  const isFocused = hoveredModelId === m.modelId;
                  const pct =
                    chartMetric === 'accuracy'
                      ? m.accuracyPct
                      : chartMetric === 'latency'
                      ? Math.round((m.avgLatencyMs / maxModelLatency) * 100)
                      : Math.round((m.total / maxModelVolume) * 100);
                  const displayVal =
                    chartMetric === 'accuracy'
                      ? `${m.accuracyPct}%`
                      : chartMetric === 'latency'
                      ? `${m.avgLatencyMs} ms`
                      : `${m.total} resp`;

                  return (
                    <div
                      key={m.modelId}
                      onMouseEnter={() => setHoveredModelId(m.modelId)}
                      onMouseLeave={() => setHoveredModelId(null)}
                      className={`rounded-xl border p-3.5 transition-all cursor-default ${
                        isFocused
                          ? 'border-sky-400/60 bg-[#111B33]'
                          : 'border-slate-800/80 bg-[#070C18]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-white truncate">{m.modelName}</span>
                          <span
                            className={`shrink-0 font-medium ${
                              m.isDemo ? 'text-amber-300' : 'text-emerald-400'
                            }`}
                          >
                            {m.isDemo ? 'Demo Result' : 'Live'}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-white tabular-nums shrink-0">
                          {displayVal}
                        </span>
                      </div>

                      <div className="mt-2.5 h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(4, pct)}%` }}
                          transition={{ duration: 0.4, delay: idx * 0.05 }}
                          className={`h-full rounded-full ${
                            m.isDemo
                              ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                              : chartMetric === 'latency'
                              ? 'bg-gradient-to-r from-sky-400 to-cyan-300'
                              : 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Inspected Model Readout Strip */}
              {inspectedModel && (
                <div className="rounded-xl border border-slate-800 bg-[#070C18] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-slate-300">
                    <span className="font-semibold text-white">{inspectedModel.modelName}</span>
                    <span className="text-slate-500"> · {inspectedModel.provider}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                    <span className="text-emerald-400">{inspectedModel.correct} correct</span>
                    <span className="text-rose-400">{inspectedModel.incorrect} incorrect</span>
                    <span className="text-amber-300">{inspectedModel.needsReview} review</span>
                    <span className="text-sky-300">{inspectedModel.avgLatencyMs} ms avg</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {models.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-800/80 bg-[#070C18] p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{m.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                        {m.description}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-medium shrink-0 ${
                        !m.available
                          ? 'text-rose-400'
                          : m.isDemo
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {!m.available ? 'Offline' : m.isDemo ? 'Demo' : 'Ready'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-4 py-3 text-xs">
                <span className="text-slate-200">
                  No model runs stored yet. Start a benchmark to compare live accuracy and latency.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('new-evaluation')}
                  className="font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0"
                >
                  Start Benchmark
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 4. Visual Task Distribution Section (All 5 Core Tasks) */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-800/90 bg-[#0B1222] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <PieChart className="h-4 w-4 text-purple-400" />
                <h2 className="text-base font-semibold text-white">Visual Task Distribution</h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Question coverage &amp; accuracy across all 5 vision domains.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-300 tabular-nums">
              {stats.totalTaskQuestions} Q
            </span>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
            {/* SVG Donut Chart */}
            <div className="relative h-36 w-36 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                <circle
                  cx="66"
                  cy="66"
                  r="54"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="12"
                />
                {stats.totalTaskQuestions > 0 &&
                  donutSegments.map((seg) =>
                    seg.dash > 0 ? (
                      <circle
                        key={seg.task}
                        cx="66"
                        cy="66"
                        r="54"
                        fill="none"
                        stroke={TASK_COLORS[seg.task].stroke}
                        strokeWidth="12"
                        strokeDasharray={`${seg.dash} ${seg.gap}`}
                        strokeDashoffset={-seg.offset}
                        strokeLinecap="butt"
                      />
                    ) : null
                  )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold text-white font-mono tabular-nums">
                  {stats.totalTaskQuestions}
                </span>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                  Questions
                </span>
              </div>
            </div>

            {/* 5 Visual Task Breakdown Rows */}
            <div className="w-full space-y-2.5">
              {stats.taskDistribution.map((item) => {
                const palette = TASK_COLORS[item.task];
                return (
                  <button
                    key={item.task}
                    type="button"
                    onClick={() => onNavigate('generate-test')}
                    className="w-full text-left rounded-lg border border-slate-800/80 bg-[#070C18] hover:border-slate-700 px-3 py-2 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${palette.dot}`} />
                        <span className="font-medium text-slate-100 truncate">{item.task}</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums shrink-0 text-[11px]">
                        <span className="text-slate-400">{item.questionCount} Q</span>
                        <span className="font-semibold text-white">
                          {item.accuracyPct !== null ? `${item.accuracyPct}%` : '—'}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${palette.bar}`}
                        style={{
                          width: `${
                            stats.totalTaskQuestions > 0 ? Math.max(4, item.sharePct) : 0
                          }%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 5. Recent Benchmark Activity + Recent Evaluations Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Benchmark Activity Feed */}
        <section className="lg:col-span-4 rounded-2xl border border-slate-800/90 bg-[#0B1222] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-400" />
              <h2 className="text-base font-semibold text-white">Recent Benchmark Activity</h2>
            </div>
            <Sparkles className="h-4 w-4 text-purple-400" />
          </div>

          {recentActivity.length === 0 ? (
            <div className="rounded-xl border border-slate-800/80 bg-[#070C18] p-5 text-center space-y-3">
              <Clock className="mx-auto h-6 w-6 text-slate-500" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-white">No benchmark activity yet</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Uploaded image analyses and programmatic test runs will appear here in real time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('upload-image')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-sky-200"
              >
                Upload an Image
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentActivity.map((session) => {
                const m = computeSessionMetrics(session);
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => onOpenSession(session.id)}
                    className="w-full text-left rounded-xl border border-slate-800/80 bg-[#070C18] hover:border-indigo-500/50 hover:bg-[#0F172A] p-3.5 transition-all space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-sky-300">
                        {session.sourceType === 'uploaded' ? 'Auto Upload' : 'Generated Scene'}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {new Date(session.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white truncate">{session.title}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <span>
                        {m.totalQuestions} questions · {session.selectedModelIds.length} models
                      </span>
                      <span className="font-mono font-semibold text-emerald-400">
                        {m.overallAccuracyPct}% acc
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Evaluations Table with Direct Report Links */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-800/90 bg-[#0B1222] overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-800/80">
            <div>
              <h2 className="text-base font-semibold text-white">Recent Evaluations</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Open any completed session to inspect question-level verdicts and evidence regions.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {sessions.length > 0 && (
                <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070B16] p-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'live', label: 'Live' },
                      { id: 'demo', label: 'Demo' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTableFilter(f.id)}
                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                        tableFilter === f.id
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap"
                >
                  Full Archive
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="flex-1 px-6 py-14 text-center flex flex-col items-center justify-center space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#070C18] text-indigo-400">
                <History className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">
                  {sessions.length === 0
                    ? 'No evaluation reports generated yet'
                    : 'No sessions match this filter'}
                </h3>
                <p className="mx-auto max-w-sm text-xs text-slate-400 leading-relaxed">
                  {sessions.length === 0
                    ? 'Upload an image or generate an automated test scene to run your first verified AI vision benchmark.'
                    : 'Switch the origin filter above to view your saved sessions.'}
                </p>
              </div>
              {sessions.length === 0 && (
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('upload-image')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Upload Your Image
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('generate-test')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070C18] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600 transition-colors"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-sky-300" />
                    Generate AI Vision Test
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-[#070C18] text-xs font-medium text-slate-400">
                    <th className="py-3 px-5">Evaluation</th>
                    <th className="py-3 px-4">Origin</th>
                    <th className="py-3 px-4 text-right">Questions</th>
                    <th className="py-3 px-4 text-right">Models</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-5 text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {filteredSessions.map((session) => {
                    const summary = computeSessionMetrics(session);
                    return (
                      <tr
                        key={session.id}
                        className="hover:bg-[#111B33]/75 transition-colors"
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3">
                            <img
                              src={session.imageDataUrl}
                              alt={session.title}
                              referrerPolicy="no-referrer"
                              className="h-9 w-12 rounded border border-slate-700 object-cover bg-slate-900 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-white truncate max-w-[230px]">
                                {session.title}
                              </div>
                              <div className="text-xs text-slate-400">
                                {session.category} ·{' '}
                                {new Date(session.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {session.isDemoSession ? (
                            <span className="font-medium text-amber-300">Demo Result</span>
                          ) : (
                            <span className="font-medium text-emerald-400">Live Verified</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                          {summary.totalQuestions}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                          {session.selectedModelIds.length}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-white">
                          {summary.overallAccuracyPct}%
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenSession(session.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 hover:border-sky-400/60 transition-colors whitespace-nowrap"
                          >
                            View Report
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
