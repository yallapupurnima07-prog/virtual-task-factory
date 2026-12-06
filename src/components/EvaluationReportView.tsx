import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FlaskConical,
  HelpCircle,
  Printer,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { EvaluationSession, NavRoute, VerificationStatus } from '../types';
import { computeSessionMetrics } from '../utils/analytics';
import { downloadSessionCsv } from '../utils/exportReport';
import { EvidenceImageCanvas } from './EvidenceImageCanvas';
import { InteractiveStepper } from './InteractiveStepper';

interface EvaluationReportViewProps {
  session: EvaluationSession | null;
  onUpdateSession: (updated: EvaluationSession) => void;
  onNavigate: (route: NavRoute) => void;
}

export const EvaluationReportView: React.FC<EvaluationReportViewProps> = ({
  session,
  onUpdateSession,
  onNavigate,
}) => {
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(0);
  const [hoveredModelId, setHoveredModelId] = useState<string | null>(null);
  const [expandedModelIds, setExpandedModelIds] = useState<Record<string, boolean>>({});

  if (!session) {
    return (
      <div className="rounded-2xl border border-slate-800/90 bg-[#0D1424] px-6 py-16 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
          <FlaskConical className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-mono tracking-wide text-cyan-300">AI PERFORMANCE ARENA</p>
          <h2 className="text-xl font-bold text-white">No Evaluation Selected</h2>
          <p className="mx-auto max-w-md text-sm text-slate-400">
            Run a new benchmark in the Visual Intelligence Lab or open a saved session from History
            to inspect side-by-side model accuracy and visual evidence.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('new-evaluation')}
            className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            Start New Evaluation
          </button>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="rounded-lg border border-slate-700 bg-[#090F1D] px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-600 transition-colors"
          >
            Browse History
          </button>
        </div>
      </div>
    );
  }

  const metrics = computeSessionMetrics(session);
  const safeIdx = Math.min(selectedQuestionIdx, Math.max(0, session.evaluations.length - 1));
  const activeEval = session.evaluations[safeIdx];
  const hasHumanReviewed = session.evaluations.some((ev) =>
    ev.results.some((r) => r.resultOrigin === 'human_reviewed')
  );
  const maxLatency = Math.max(1, ...metrics.modelStats.map((m) => m.avgLatencyMs));

  const toggleExpanded = (key: string) => {
    setExpandedModelIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleHumanReview = (
    questionId: string,
    modelId: string,
    newStatus: 'correct' | 'incorrect'
  ) => {
    const updatedEvaluations = session.evaluations.map((ev) => {
      if (ev.question.id !== questionId) return ev;
      return {
        ...ev,
        results: ev.results.map((res) => {
          if (res.modelId !== modelId) return res;
          return {
            ...res,
            status: newStatus as VerificationStatus,
            resultOrigin: 'human_reviewed' as const,
            reviewedByHuman: true,
            errorType:
              newStatus === 'correct'
                ? ('None' as const)
                : res.errorType === 'None'
                ? ('Misclassification' as const)
                : res.errorType,
            mismatchExplanation:
              newStatus === 'correct'
                ? 'Verified correct via human review.'
                : `Confirmed incorrect via human review (expected "${ev.question.groundTruth}").`,
          };
        }),
      };
    });

    onUpdateSession({
      ...session,
      evaluations: updatedEvaluations,
    });
  };

  return (
    <div className="space-y-6">
      {/* Arena Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 font-medium text-cyan-300 hover:text-cyan-200 no-print"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              History
            </button>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-cyan-300">AI PERFORMANCE ARENA</span>
            <span aria-hidden="true">·</span>
            <span>{session.category}</span>
            <span aria-hidden="true">·</span>
            <span>{new Date(session.createdAt).toLocaleString()}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">{session.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
          <button
            type="button"
            onClick={() => downloadSessionCsv(session)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1424] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-300" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500 transition-all whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      <div className="no-print">
        <InteractiveStepper currentStage={6} />
      </div>

      {/* Provenance & Trust Distinction Banner */}
      <div
        className={`rounded-xl border px-5 py-3.5 text-xs flex flex-wrap items-center justify-between gap-3 ${
          session.isDemoSession
            ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {session.isDemoSession ? (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          )}
          <span>
            {session.isDemoSession
              ? 'Demo Simulation Included: Simulated model outputs are explicitly labeled "Demo Result" and kept distinct from live evaluations.'
              : 'Live Verified Evaluation: All responses were produced by server-side vision API calls and verified against independent ground truth.'}
          </span>
        </div>
        {hasHumanReviewed && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-300">
            <UserCheck className="h-3.5 w-3.5" />
            Includes Human-Reviewed Decisions
          </span>
        )}
      </div>

      {/* 4-Column Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5">
          <div className="text-xs font-medium text-slate-400">Overall Verified Accuracy</div>
          <div className="mt-2 text-3xl font-bold text-white tabular-nums font-display">
            {metrics.overallAccuracyPct}%
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {metrics.correctCount} / {metrics.correctCount + metrics.incorrectCount} decidable
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5">
          <div className="text-xs font-medium text-slate-400">Correct Responses</div>
          <div className="mt-2 text-3xl font-bold text-emerald-400 tabular-nums font-display">
            {metrics.correctCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">Matched verified ground truth</div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5">
          <div className="text-xs font-medium text-slate-400">Incorrect Responses</div>
          <div className="mt-2 text-3xl font-bold text-rose-400 tabular-nums font-display">
            {metrics.incorrectCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">Failed verification criteria</div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5">
          <div className="text-xs font-medium text-slate-400">Needs Review</div>
          <div className="mt-2 text-3xl font-bold text-amber-300 tabular-nums font-display">
            {metrics.needsReviewCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">Flagged for human adjudication</div>
        </div>
      </div>

      {/* Hero Visual: Model Comparison Arena Chart */}
      <section className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#0D1424] via-[#0B1120] to-[#11162C] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">
                Model Accuracy &amp; Latency Comparison
              </h2>
              <p className="text-xs text-slate-400">
                Hover or inspect any model to compare accuracy, outcome distribution, and response
                speed.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
              Correct
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" />
              Incorrect
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
              Needs Review
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {metrics.modelStats.map((m, idx) => {
            const isHovered = hoveredModelId === m.modelId;
            const totalSafe = Math.max(1, m.total);
            const correctPct = (m.correct / totalSafe) * 100;
            const incorrectPct = (m.incorrect / totalSafe) * 100;
            const reviewPct = (m.needsReview / totalSafe) * 100;
            const latencyPct = Math.max(6, (m.avgLatencyMs / maxLatency) * 100);

            return (
              <motion.div
                key={m.modelId}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.06 }}
                onMouseEnter={() => setHoveredModelId(m.modelId)}
                onMouseLeave={() => setHoveredModelId(null)}
                className={`rounded-xl border p-4 transition-all ${
                  isHovered
                    ? 'border-cyan-500/60 bg-[#121B32]'
                    : 'border-slate-800/80 bg-[#080D1A]'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{m.modelName}</span>
                      <span className="text-xs text-slate-400">· {m.provider}</span>
                      <span
                        className={`text-xs font-medium ${
                          m.isDemo ? 'text-amber-300' : 'text-emerald-400'
                        }`}
                      >
                        {m.isDemo ? 'Demo Result' : 'Live'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 tabular-nums">
                      <span className="text-emerald-400">{m.correct} correct</span>
                      <span className="text-rose-400">{m.incorrect} incorrect</span>
                      <span className="text-amber-300">{m.needsReview} review</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0 tabular-nums font-mono">
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400 flex items-center justify-end gap-1">
                        <Clock className="h-3 w-3 text-cyan-400" />
                        Avg Latency
                      </div>
                      <div className="text-sm font-semibold text-slate-200">
                        {m.avgLatencyMs} ms
                      </div>
                    </div>
                    <div className="text-right min-w-[68px]">
                      <div className="text-[11px] text-slate-400">Accuracy</div>
                      <div className="text-2xl font-bold text-white">{m.accuracyPct}%</div>
                    </div>
                  </div>
                </div>

                {/* Stacked Outcome Bar + Latency Bar */}
                <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-8 space-y-1">
                    <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden flex">
                      {correctPct > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${correctPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.06 }}
                          className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400"
                        />
                      )}
                      {incorrectPct > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${incorrectPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.06 }}
                          className="h-full bg-rose-500"
                        />
                      )}
                      {reviewPct > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${reviewPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.06 }}
                          className="h-full bg-amber-400"
                        />
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-4 flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${latencyPct}%` }}
                        transition={{ duration: 0.45, delay: idx * 0.06 }}
                        className="h-full rounded-full bg-cyan-400/80"
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums w-14 text-right">
                      {m.avgLatencyMs}ms
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Breakdown Row: By Visual Task, By Difficulty, Common Error Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Performance by Task */}
        <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Performance by Visual Task</h3>
          <div className="space-y-3">
            {metrics.byTask.map((item) => (
              <div key={item.label} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 truncate">{item.label}</span>
                  <span className="font-mono tabular-nums text-white font-semibold">
                    {item.accuracyPct}% ({item.correct}/{item.total})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                    style={{ width: `${Math.max(4, item.accuracyPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Performance by Difficulty */}
        <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Performance by Difficulty</h3>
          <div className="space-y-3">
            {metrics.byDifficulty.map((item) => (
              <div key={item.label} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="font-mono tabular-nums text-white font-semibold">
                    {item.accuracyPct}% ({item.correct}/{item.total})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.label === 'Hard'
                        ? 'bg-violet-500'
                        : item.label === 'Medium'
                        ? 'bg-indigo-500'
                        : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(4, item.accuracyPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Common Error Categories */}
        <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Common Error Categories</h3>
          {metrics.errorCounts.length === 0 ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-300">
              Zero verification errors observed across all evaluated model responses.
            </div>
          ) : (
            <div className="space-y-2.5">
              {metrics.errorCounts.map((err) => (
                <div
                  key={err.errorType}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080D1A] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-slate-200">{err.errorType}</span>
                  <span className="font-mono font-bold text-rose-400 tabular-nums">
                    {err.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Visual Evidence Viewer & Question-Level Side-by-Side Comparison */}
      {activeEval && (
        <section className="rounded-2xl border border-slate-800/90 bg-[#0D1424] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Visual Evidence Viewer &amp; Question Inspection
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Switch questions to inspect localized image evidence, verified ground truth, and
                individual model answers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 bg-[#080D1A] border border-slate-800 p-1 rounded-lg no-print">
              {session.evaluations.map((ev, idx) => (
                <button
                  key={ev.question.id}
                  type="button"
                  onClick={() => setSelectedQuestionIdx(idx)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    safeIdx === idx
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Q{idx + 1} · {ev.question.taskType.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Evidence Viewer */}
            <div className="lg:col-span-5">
              <EvidenceImageCanvas
                imageDataUrl={session.imageDataUrl}
                alt={session.title}
                regions={activeEval.question.evidenceRegions ?? []}
              />
            </div>

            {/* Ground Truth & Model Responses */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-cyan-500/30 bg-[#080D1A] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                  <span className="text-cyan-300">{activeEval.question.taskType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeEval.question.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span>Rule: {activeEval.question.verificationMethod}</span>
                </div>

                <p className="text-base font-semibold text-white leading-snug">
                  {activeEval.question.prompt}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-400">Ground Truth:</span>
                  <span className="font-mono font-bold text-cyan-200 bg-[#0D1424] border border-cyan-500/30 px-2.5 py-0.5 rounded">
                    {activeEval.question.groundTruth}
                  </span>
                  <span className="text-slate-300 font-medium">
                    (
                    {activeEval.question.groundTruthSource === 'programmatic_metadata'
                      ? 'Programmatic Metadata'
                      : activeEval.question.groundTruthSource === 'independently_verified'
                      ? 'Independently Verified'
                      : activeEval.question.groundTruthSource === 'human_confirmed'
                      ? 'Human Confirmed'
                      : activeEval.question.groundTruthSource === 'ai_proposed'
                      ? 'AI-Proposed (Unverified)'
                      : 'User Confirmed'}
                    {activeEval.question.confidence
                      ? ` · ${activeEval.question.confidence} Confidence`
                      : ''}
                    )
                  </span>
                </div>

                {activeEval.question.supportingEvidence && (
                  <p className="text-xs text-slate-300 pt-1">
                    <span className="font-medium text-slate-200">Supporting Evidence:</span>{' '}
                    {activeEval.question.supportingEvidence}
                  </p>
                )}
              </div>

              {/* Side-by-Side Model Cards */}
              <div className="space-y-3">
                {activeEval.results.map((res) => {
                  const expandKey = `${activeEval.question.id}:${res.modelId}`;
                  const isExpanded = expandedModelIds[expandKey] ?? true;

                  return (
                    <div
                      key={res.modelId}
                      className="rounded-xl border border-slate-800/90 bg-[#090F1D] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">{res.modelName}</span>
                          <span className="text-xs text-slate-400">
                            ·{' '}
                            {res.resultOrigin === 'demo_result'
                              ? 'Demo Result'
                              : res.resultOrigin === 'human_reviewed'
                              ? 'Human Reviewed'
                              : 'Verified Ground Truth'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-slate-400 tabular-nums">
                            {res.latencyMs} ms
                          </span>

                          {res.status === 'correct' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                              <CheckCircle2 className="h-4 w-4" />
                              Correct
                            </span>
                          )}
                          {res.status === 'incorrect' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400">
                              <XCircle className="h-4 w-4" />
                              Incorrect
                            </span>
                          )}
                          {res.status === 'needs_review' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                              <HelpCircle className="h-4 w-4" />
                              Needs Review
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleExpanded(expandKey)}
                            className="p-1 text-slate-400 hover:text-white no-print"
                            aria-label="Toggle reasoning details"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-lg bg-[#070B14] border border-slate-800 px-3 py-2.5">
                          <div className="text-slate-400">Model Answer</div>
                          <div className="mt-1 font-mono font-semibold text-white break-words">
                            {res.rawAnswer || '—'}
                          </div>
                        </div>

                        <div className="rounded-lg bg-[#070B14] border border-slate-800 px-3 py-2.5">
                          <div className="text-slate-400">Verification Verdict</div>
                          <div className="mt-1 text-slate-200">{res.mismatchExplanation}</div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="space-y-2.5 pt-1">
                          {res.reasoning && (
                            <p className="text-xs text-slate-300 leading-relaxed">
                              <span className="font-medium text-slate-200">
                                Model Visual Explanation:
                              </span>{' '}
                              {res.reasoning}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 no-print">
                            <span className="text-[11px] font-mono text-slate-400">
                              {res.errorType !== 'None'
                                ? `Error Category: ${res.errorType}`
                                : 'Status: Exact / Verified Match'}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleHumanReview(activeEval.question.id, res.modelId, 'correct')
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  res.status === 'correct' && res.reviewedByHuman
                                    ? 'bg-emerald-600 text-white'
                                    : 'border border-slate-700 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300'
                                }`}
                              >
                                Mark Correct
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleHumanReview(
                                    activeEval.question.id,
                                    res.modelId,
                                    'incorrect'
                                  )
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  res.status === 'incorrect' && res.reviewedByHuman
                                    ? 'bg-rose-600 text-white'
                                    : 'border border-slate-700 text-slate-300 hover:border-rose-500/50 hover:text-rose-300'
                                }`}
                              >
                                Mark Incorrect
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
