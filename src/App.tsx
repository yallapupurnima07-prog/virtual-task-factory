/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FlaskConical,
  History,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  ScanEye,
  Settings,
  X,
} from 'lucide-react';
import type { NavRoute } from './types';
import { useEvaluation } from './context/EvaluationContext';
import { DashboardView } from './components/DashboardView';
import { NewEvaluationHub } from './components/NewEvaluationHub';
import { EvaluationWorkflow } from './components/EvaluationWorkflow';
import { UploadPipelineWorkflow } from './components/UploadPipelineWorkflow';
import { EvaluationReportView } from './components/EvaluationReportView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: {
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-evaluation', label: 'Visual Lab', icon: PlusCircle },
  { id: 'upload-image', label: 'Upload Image', icon: ImagePlus },
  { id: 'generate-test', label: 'Generate Test', icon: FlaskConical },
  { id: 'compare-models', label: 'Performance Arena', icon: BarChart3 },
  { id: 'history', label: 'Evaluation History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const {
    route,
    navigate,
    loadingInitial,
    models,
    geminiConfigured,
    storageMode,
    settings,
    updateSettings,
    sessions,
    activeSession,
    openSession,
    updateSession,
    deleteSession,
    clearAllSessions,
    unfinishedDrafts,
    resumeDraft,
    discardDraft,
    startNewDraft,
    saveStatus,
    saveError,
    retrySave,
  } = useEvaluation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleNavigate = (nextRoute: NavRoute) => {
    navigate(nextRoute);
    setMobileMenuOpen(false);
  };

  const handleOpenSession = (sessionId: string) => {
    openSession(sessionId);
    setMobileMenuOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === route)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-[#060A13] text-slate-100 flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/90 bg-[#090E1B] transition-[width] duration-200 z-30 ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="flex items-center gap-2.5 text-left text-sm font-bold tracking-tight text-white whitespace-nowrap overflow-hidden"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-cyan-500 text-white">
                <ScanEye className="h-4 w-4" />
              </span>
              <span className="truncate">Visual Task Factory</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className={`p-1.5 rounded-lg text-slate-400 hover:bg-slate-800/70 hover:text-white transition-colors ${
              sidebarCollapsed ? 'mx-auto' : ''
            }`}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-5 space-y-1" aria-label="Primary Sidebar Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center px-2' : ''
                } ${
                  active
                    ? 'bg-indigo-500/15 text-white border border-indigo-500/40 shadow-[0_0_20px_-8px_rgba(99,102,241,0.55)]'
                    : 'text-slate-400 border border-transparent hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-cyan-300' : 'text-slate-500'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!sidebarCollapsed && (
          <div className="p-4 border-t border-slate-800/80 text-[11px] font-mono text-slate-500">
            Test. Compare. Verify.
          </div>
        )}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-68 max-w-[82vw] bg-[#090E1B] h-full border-r border-slate-800 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2 text-sm font-bold text-white whitespace-nowrap">
                <ScanEye className="h-4 w-4 text-cyan-300" />
                <span>Visual Task Factory</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-indigo-500/15 text-white border border-indigo-500/40'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-cyan-300' : 'text-slate-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        {/* Top Glass Header */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-300 hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-400 truncate">
              <span className="font-medium text-slate-300 hidden sm:inline whitespace-nowrap">
                Visual Task Factory
              </span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-white truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {saveStatus !== 'idle' && (
              <div
                className="flex items-center gap-1.5 text-xs"
                role="status"
                aria-live="polite"
              >
                {saveStatus === 'saving' && (
                  <span className="inline-flex items-center gap-1.5 text-sky-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </span>
                )}
                {saveStatus === 'saved' && (
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="sm:hidden">Saved</span>
                    <span className="hidden sm:inline">All changes saved.</span>
                  </span>
                )}
                {saveStatus === 'error' && (
                  <span
                    className="inline-flex items-center gap-1.5 text-amber-300"
                    title={saveError || undefined}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    <span>Unable to save.</span>
                    <button
                      type="button"
                      onClick={() => void retrySave()}
                      className="font-semibold underline underline-offset-2 text-amber-200 hover:text-white"
                    >
                      Retry.
                    </button>
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleNavigate('new-evaluation')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500 transition-all whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Start Evaluation
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1360px] w-full mx-auto">
          {loadingInitial ? (
            <div className="space-y-4">
              <div className="h-44 rounded-2xl bg-[#0D1424] border border-slate-800/80 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="h-28 rounded-xl bg-[#0D1424] border border-slate-800/80 animate-pulse" />
                <div className="h-28 rounded-xl bg-[#0D1424] border border-slate-800/80 animate-pulse" />
                <div className="h-28 rounded-xl bg-[#0D1424] border border-slate-800/80 animate-pulse" />
                <div className="h-28 rounded-xl bg-[#0D1424] border border-slate-800/80 animate-pulse" />
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={route}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                {route === 'dashboard' && (
                  <DashboardView
                    sessions={sessions}
                    unfinishedDrafts={unfinishedDrafts}
                    models={models}
                    geminiConfigured={geminiConfigured}
                    onNavigate={handleNavigate}
                    onOpenSession={handleOpenSession}
                    onResumeDraft={resumeDraft}
                    onDiscardDraft={(id) => void discardDraft(id)}
                    onStartNewDraft={(mode) => startNewDraft(mode, true)}
                  />
                )}
                {route === 'new-evaluation' && (
                  <NewEvaluationHub onNavigate={handleNavigate} />
                )}
                {route === 'upload-image' && <UploadPipelineWorkflow />}
                {route === 'generate-test' && <EvaluationWorkflow />}
                {route === 'compare-models' && (
                  <EvaluationReportView
                    session={activeSession}
                    onUpdateSession={updateSession}
                    onNavigate={handleNavigate}
                  />
                )}
                {route === 'history' && (
                  <HistoryView
                    sessions={sessions}
                    onOpenSession={handleOpenSession}
                    onDeleteSession={deleteSession}
                    onNavigate={handleNavigate}
                  />
                )}
                {route === 'settings' && (
                  <SettingsView
                    settings={settings}
                    models={models}
                    geminiConfigured={geminiConfigured}
                    storageMode={storageMode}
                    sessionCount={sessions.length}
                    onUpdateSettings={updateSettings}
                    onClearAllSessions={clearAllSessions}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
    </div>
  );
}
