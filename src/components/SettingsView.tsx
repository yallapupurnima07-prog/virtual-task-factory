import React, { useState } from 'react';
import { CheckCircle2, Database, Server, Shield, Trash2 } from 'lucide-react';
import type { AppSettings, VerificationMethod, VisionModelConfig } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  models: VisionModelConfig[];
  geminiConfigured: boolean;
  storageMode: string;
  sessionCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onClearAllSessions: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  models,
  geminiConfigured,
  storageMode,
  sessionCount,
  onUpdateSettings,
  onClearAllSessions,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const toggleDefaultModel = (id: string) => {
    const exists = settings.defaultModelIds.includes(id);
    const next = exists
      ? settings.defaultModelIds.filter((m) => m !== id)
      : [...settings.defaultModelIds, id];
    onUpdateSettings({ ...settings, defaultModelIds: next });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs font-mono tracking-wide text-cyan-300">WORKSTATION CONFIGURATION</p>
        <h1 className="text-2xl font-bold text-white mt-1">Settings &amp; Environment</h1>
        <p className="mt-1 text-sm text-slate-400">
          Configure verification engine rules, default benchmark models, and inspect server storage
          readiness.
        </p>
      </div>

      {/* Server & Credential Readiness */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Server className="h-4 w-4 text-cyan-400" />
          Backend &amp; AI Integration Status
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 space-y-1.5">
            <div className="text-slate-400 font-medium">Gemini Server API Credential</div>
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              {geminiConfigured ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Configured via Server Environment
                </>
              ) : (
                <span className="text-amber-300">
                  Not Configured — Add GEMINI_API_KEY in Settings &gt; Secrets
                </span>
              )}
            </div>
            <p className="text-slate-400 pt-1 leading-relaxed">
              All vision model inference executes strictly on the Express backend. Secrets never
              enter browser bundles.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 space-y-1.5">
            <div className="text-slate-400 font-medium">Evaluation Storage Backend</div>
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-400" />
              {storageMode === 'persistent-server-json'
                ? 'Persistent Server JSON Store'
                : 'Session Storage'}
            </div>
            <p className="text-slate-400 pt-1 leading-relaxed">
              Currently storing {sessionCount} evaluation session(s) on the server filesystem.
            </p>
          </div>
        </div>
      </section>

      {/* Verification Engine Defaults */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Shield className="h-4 w-4 text-indigo-400" />
          Verification Engine Defaults
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Default Comparison Method
            </label>
            <select
              value={settings.defaultVerificationMethod}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultVerificationMethod: e.target.value as VerificationMethod,
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="normalized">Normalized Text (Case &amp; punctuation insensitive)</option>
              <option value="exact">Exact Character Match</option>
              <option value="numerical">Numerical Comparison</option>
              <option value="human_review">Always Flag for Human Review</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Numerical Tolerance (+/-)
            </label>
            <input
              type="number"
              min={0}
              step={0.1}
              value={settings.numericTolerance}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  numericTolerance: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-400">
              Set to 0 for strict integer counts (recommended for counting benchmarks).
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
          <div className="text-xs font-medium text-slate-300">Default Models Selected</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {models.map((m) => (
              <label
                key={m.id}
                className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#080D1A] px-3.5 py-2.5 text-xs cursor-pointer hover:border-slate-700"
              >
                <input
                  type="checkbox"
                  checked={settings.defaultModelIds.includes(m.id)}
                  onChange={() => toggleDefaultModel(m.id)}
                  className="h-4 w-4 rounded border-slate-600 bg-[#0D1424] text-indigo-500"
                />
                <span className="font-medium text-slate-200 truncate">{m.name}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1424] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Clear Saved Evaluation History</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Permanently remove all {sessionCount} saved evaluation session(s) from the server store.
          </p>
        </div>
        {!confirmClear ? (
          <button
            type="button"
            disabled={sessionCount === 0}
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All History
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClearAllSessions();
                setConfirmClear(false);
              }}
              className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
            >
              Confirm Delete All
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
