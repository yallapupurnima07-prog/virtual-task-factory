import React from 'react';
import { ArrowRight, CheckCircle2, FlaskConical, ImagePlus, PlusCircle } from 'lucide-react';
import type { NavRoute } from '../types';
import { getDraftStageLabel, isDraftMeaningful, useEvaluation } from '../context/EvaluationContext';
import { InteractiveStepper } from './InteractiveStepper';

interface NewEvaluationHubProps {
  onNavigate: (route: NavRoute) => void;
}

export const NewEvaluationHub: React.FC<NewEvaluationHubProps> = ({ onNavigate }) => {
  const { activeUploadDraft, activeGenerateDraft, startNewDraft } = useEvaluation();

  const hasSavedUpload = isDraftMeaningful(activeUploadDraft);
  const hasSavedGenerate = isDraftMeaningful(activeGenerateDraft);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-mono tracking-wide text-cyan-300">VISUAL INTELLIGENCE LAB</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          Choose Your Evaluation Track
        </h1>
        <p className="max-w-2xl text-sm text-slate-300 leading-relaxed">
          Evaluate real-world imagery through our automated analysis and independent blind
          verification pipeline, or synthesize controlled visual benchmarks with exact programmatic
          ground truth.
        </p>
      </div>

      <InteractiveStepper currentStage={1} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Track A: Upload My Image */}
        <div className="group rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#0D1424] to-[#111830] hover:border-indigo-500/60 p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
                <ImagePlus className="h-6 w-6" />
              </div>
              <span className="text-xs font-mono text-indigo-300">Track A · Automated</span>
            </div>

            <div>
              <h2 className="text-xl font-semibold text-white">Upload My Image</h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Drop any JPG, PNG, or WEBP image. The workstation automatically inventories objects,
                OCR text, counts, and spatial relations, generates balanced questions, and runs an
                independent blind verification pass.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-300 pt-1">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Zero manual question writing or manual ground-truth entry required
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Separate blind verification model flags uncertain items for human review
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Localized evidence regions projected onto your uploaded image
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('upload-image')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white hover:from-indigo-500 hover:to-violet-500 transition-all whitespace-nowrap"
            >
              {hasSavedUpload
                ? `Resume Upload (${getDraftStageLabel(activeUploadDraft)})`
                : 'Open Upload Pipeline'}
              <ArrowRight className="h-4 w-4" />
            </button>
            {hasSavedUpload && (
              <button
                type="button"
                onClick={() => startNewDraft('upload', true)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090F1D] px-4 py-2 text-xs font-semibold text-slate-300 hover:border-indigo-400/50 hover:text-white transition-colors"
              >
                <PlusCircle className="h-3.5 w-3.5 text-indigo-300" />
                Start Fresh Upload Draft
              </button>
            )}
          </div>
        </div>

        {/* Track B: Generate a Test Automatically */}
        <div className="group rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#0D1424] to-[#0B1926] hover:border-cyan-500/60 p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
                <FlaskConical className="h-6 w-6" />
              </div>
              <span className="text-xs font-mono text-cyan-300">Track B · Programmatic</span>
            </div>

            <div>
              <h2 className="text-xl font-semibold text-white">Generate a Test Automatically</h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Synthesize controlled high-resolution test scenes across 6 real-world categories,
                5 visual reasoning tasks, and 3 difficulty levels with mathematically exact
                ground-truth metadata.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-300 pt-1">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
                100% deterministic ground truth independent of any evaluated AI model
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
                Retail, Agriculture, Traffic, Industrial, Everyday Objects, and Charts
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
                Pixel-exact evidence bounding boxes generated alongside each scene
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('generate-test')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-5 py-3 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-400/60 transition-all whitespace-nowrap"
            >
              {hasSavedGenerate
                ? `Resume Test (${activeGenerateDraft.category})`
                : 'Launch Scene Generator'}
              <ArrowRight className="h-4 w-4" />
            </button>
            {hasSavedGenerate && (
              <button
                type="button"
                onClick={() => startNewDraft('generate', true)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090F1D] px-4 py-2 text-xs font-semibold text-slate-300 hover:border-cyan-400/50 hover:text-white transition-colors"
              >
                <PlusCircle className="h-3.5 w-3.5 text-cyan-300" />
                Start Fresh Test Draft
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
