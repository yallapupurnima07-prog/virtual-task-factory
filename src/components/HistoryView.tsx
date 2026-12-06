import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  GitCompare,
  History,
  Search,
  Trash2,
} from 'lucide-react';
import type { EvaluationSession, NavRoute } from '../types';
import { computeSessionMetrics } from '../utils/analytics';
import { downloadSessionCsv } from '../utils/exportReport';

interface HistoryViewProps {
  sessions: EvaluationSession[];
  onOpenSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onNavigate: (route: NavRoute) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  onOpenSession,
  onDeleteSession,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState<'all' | 'live' | 'demo'>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (originFilter === 'live' && s.isDemoSession) return false;
      if (originFilter === 'demo' && !s.isDemoSession) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.evaluations.some((ev) => ev.question.prompt.toLowerCase().includes(q))
      );
    });
  }, [sessions, search, originFilter]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const sessionA = sessions.find((s) => s.id === compareIds[0]);
  const sessionB = sessions.find((s) => s.id === compareIds[1]);
  const metricsA = sessionA ? computeSessionMetrics(sessionA) : null;
  const metricsB = sessionB ? computeSessionMetrics(sessionB) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-wide text-cyan-300">BENCHMARK ARCHIVE</p>
          <h1 className="text-2xl font-bold text-white mt-1">Evaluation History</h1>
          <p className="mt-1 text-sm text-slate-400">
            Reopen past evaluations in the AI Performance Arena, export CSV reports, or compare two
            sessions side by side.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('new-evaluation')}
          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500 transition-all whitespace-nowrap shrink-0"
        >
          Start Evaluation
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by session title, category, or question..."
            className="w-full rounded-lg border border-slate-800 bg-[#0D1424] pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0D1424] p-1 self-start sm:self-auto">
          {(
            [
              { id: 'all', label: 'All Sessions' },
              { id: 'live', label: 'Live Verified' },
              { id: 'demo', label: 'Demo Only' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOriginFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                originFilter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Session Comparison Panel */}
      {sessionA && sessionB && metricsA && metricsB && (
        <section className="rounded-xl border border-cyan-500/40 bg-[#0D1424] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <GitCompare className="h-4 w-4 text-cyan-400" />
              Side-by-Side Session Comparison
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              Clear Comparison
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { session: sessionA, metrics: metricsA, label: 'Session A' },
              { session: sessionB, metrics: metricsB, label: 'Session B' },
            ].map(({ session, metrics, label }) => (
              <div
                key={session.id}
                className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {label} · {session.category}
                  </span>
                  <span className={session.isDemoSession ? 'text-amber-300' : 'text-emerald-400'}>
                    {session.isDemoSession ? 'Demo Result' : 'Live Verified'}
                  </span>
                </div>
                <div className="font-semibold text-sm text-white">{session.title}</div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs tabular-nums font-mono">
                  <div>
                    <div className="text-slate-400 font-sans">Accuracy</div>
                    <div className="text-xl font-bold text-white">
                      {metrics.overallAccuracyPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-sans">Correct</div>
                    <div className="text-xl font-bold text-emerald-400">{metrics.correctCount}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-sans">Incorrect</div>
                    <div className="text-xl font-bold text-rose-400">{metrics.incorrectCount}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sessions Table */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#080D1A] text-indigo-400">
              <History className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-white">
              {sessions.length === 0 ? 'No saved evaluation sessions' : 'No matching sessions found'}
            </h3>
            <p className="mx-auto max-w-sm text-xs text-slate-400">
              {sessions.length === 0
                ? 'Complete your first benchmark in the Visual Intelligence Lab to populate your archive.'
                : 'Try adjusting your search query or origin filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#090F1D] text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Compare</th>
                  <th className="py-3 px-4">Session</th>
                  <th className="py-3 px-4">Origin</th>
                  <th className="py-3 px-4 text-right">Questions</th>
                  <th className="py-3 px-4 text-right">Accuracy</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filtered.map((s) => {
                  const m = computeSessionMetrics(s);
                  const isSelected = compareIds.includes(s.id);
                  return (
                    <tr key={s.id} className="hover:bg-[#121B30]/70 transition-colors">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleCompare(s.id)}
                          aria-label={`Select ${s.title} for comparison`}
                          className="h-4 w-4 rounded border-slate-600 bg-[#080D1A] text-cyan-400 focus:ring-cyan-500"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={s.imageDataUrl}
                            alt={s.title}
                            referrerPolicy="no-referrer"
                            className="h-10 w-14 rounded border border-slate-700 object-cover bg-slate-900 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-white truncate max-w-[260px]">
                              {s.title}
                            </div>
                            <div className="text-xs text-slate-400">
                              {s.category} · {new Date(s.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {s.isDemoSession ? (
                          <span className="font-medium text-amber-300">Demo Result</span>
                        ) : (
                          <span className="font-medium text-emerald-400">Live Verified</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-mono text-slate-300">
                        {m.totalQuestions}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-mono font-bold text-white">
                        {m.overallAccuracyPct}%
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenSession(s.id)}
                            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
                          >
                            Open Arena
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadSessionCsv(s)}
                            className="rounded-md border border-slate-700 bg-[#080D1A] p-1.5 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                            title="Download CSV"
                            aria-label="Download CSV"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSession(s.id)}
                            className="rounded-md border border-slate-700 bg-[#080D1A] p-1.5 text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
                            title="Delete Session"
                            aria-label="Delete Session"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
  );
};
