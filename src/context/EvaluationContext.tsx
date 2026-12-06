import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppSettings,
  DifficultyLevel,
  EvaluationDraft,
  EvaluationDraftMode,
  EvaluationDraftStatus,
  EvaluationSession,
  ImageCategory,
  ModelRawResponse,
  NavRoute,
  QuestionEvaluation,
  SaveIndicatorStatus,
  SceneInventory,
  TestQuestion,
  VisionModelConfig,
  VisualTaskType,
} from '../types';
import {
  buildDraftSummary,
  deleteDraftFromIndexedDB,
  loadAllDraftsFromPersistence,
  readRecoveryMetadata,
  saveDraftToIndexedDB,
  writeRecoveryMetadata,
} from '../utils/draftStorage';
import { generateProgrammaticTest } from '../utils/testGenerator';
import { verifyModelResponse } from '../utils/verification';

const DEFAULT_SETTINGS: AppSettings = {
  defaultVerificationMethod: 'normalized',
  numericTolerance: 0,
  allowDemoFallback: true,
  defaultModelIds: ['gemini-4-hydrogen-high', 'gemini-3.1-flash-lite'],
};

const SETTINGS_STORAGE_KEY = 'vtf_settings_v1';

function createDraftId(mode: EvaluationDraftMode): string {
  const prefix = mode === 'upload' ? 'draft-upload' : 'draft-gen';
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getDefaultModelIds(
  models: VisionModelConfig[],
  settings: AppSettings
): string[] {
  const availableReal = models
    .filter((m) => !m.isDemo && m.available)
    .map((m) => m.id);
  if (availableReal.length > 0) {
    const preferred = settings.defaultModelIds.filter((id) =>
      availableReal.includes(id)
    );
    return preferred.length > 0 ? preferred : availableReal.slice(0, 2);
  }
  return models.filter((m) => m.isDemo).map((m) => m.id);
}

function createEmptyDraft(
  mode: EvaluationDraftMode,
  models: VisionModelConfig[],
  settings: AppSettings
): EvaluationDraft {
  const now = new Date().toISOString();
  return {
    id: createDraftId(mode),
    mode,
    title: '',
    createdAt: now,
    updatedAt: now,
    status: 'idle',
    hasImage: false,
    imageMissingOnRecover: false,
    imageDataUrl: '',
    imageMimeType: 'image/png',
    prepStage: 0,
    pipelineError: '',
    evalError: '',
    inventory: null,
    category: 'Supermarket and retail',
    primaryTask: 'Object counting',
    difficulty: 'Medium',
    sceneSummary: '',
    questions: [],
    activeQuestionId: null,
    selectedModelIds: getDefaultModelIds(models, settings),
    completedSessionId: null,
  };
}

export function isDraftMeaningful(draft: EvaluationDraft): boolean {
  return (
    draft.hasImage ||
    Boolean(draft.imageDataUrl) ||
    draft.questions.length > 0 ||
    draft.inventory !== null ||
    draft.status !== 'idle' ||
    Boolean(draft.pipelineError)
  );
}

export function getDraftStageLabel(draft: EvaluationDraft): string {
  switch (draft.status) {
    case 'analyzing':
      return 'Analyzing image';
    case 'generating_questions':
      return 'Generating questions';
    case 'establishing_answers':
      return 'Establishing reference answers';
    case 'verifying':
      return 'Verifying answers';
    case 'running_benchmark':
      return 'Running model benchmark';
    case 'ready': {
      const activeQs = draft.questions.filter((q) => !q.excluded);
      const unconfirmed = activeQs.filter(
        (q) => !q.groundTruthConfirmed || q.groundTruthSource === 'ai_proposed'
      ).length;
      if (unconfirmed > 0) {
        return `${unconfirmed} flagged for review`;
      }
      return 'Ready to benchmark';
    }
    case 'image_uploaded':
      return 'Image uploaded';
    case 'completed':
      return 'Completed';
    case 'error':
      return draft.imageMissingOnRecover ? 'Image re-upload needed' : 'Action required';
    default:
      return 'Not started';
  }
}

interface EvaluationContextValue {
  route: NavRoute;
  navigate: (nextRoute: NavRoute) => void;
  loadingInitial: boolean;
  models: VisionModelConfig[];
  geminiConfigured: boolean;
  storageMode: string;
  settings: AppSettings;
  updateSettings: (next: AppSettings) => void;

  sessions: EvaluationSession[];
  activeSessionId: string | null;
  activeSession: EvaluationSession | null;
  openSession: (sessionId: string) => void;
  updateSession: (updated: EvaluationSession) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  clearAllSessions: () => Promise<void>;

  drafts: EvaluationDraft[];
  unfinishedDrafts: EvaluationDraft[];
  activeUploadDraft: EvaluationDraft;
  activeGenerateDraft: EvaluationDraft;
  startNewDraft: (mode: EvaluationDraftMode, navigateToWorkflow?: boolean) => EvaluationDraft;
  resumeDraft: (draftId: string) => void;
  discardDraft: (draftId: string) => Promise<void>;

  updateDraft: (
    draftId: string,
    updater: (prev: EvaluationDraft) => EvaluationDraft,
    options?: { immediate?: boolean }
  ) => void;

  setUploadedImageForDraft: (
    draftId: string,
    imageDataUrl: string,
    imageMimeType: string,
    sessionTitle: string
  ) => void;
  reattachImageToRecoveredDraft: (
    draftId: string,
    imageDataUrl: string,
    imageMimeType: string,
    reRunPipeline: boolean
  ) => void;
  startAutomatedPipeline: (draftId: string, options?: { force?: boolean }) => Promise<void>;
  generateSceneForDraft: (
    draftId: string,
    category?: ImageCategory,
    primaryTask?: VisualTaskType,
    difficulty?: DifficultyLevel
  ) => void;
  ensureGenerateDraftInitialized: (draftId: string) => void;
  runDraftBenchmark: (draftId: string) => Promise<void>;

  isPipelineInFlight: (draftId: string) => boolean;
  isBenchmarkInFlight: (draftId: string) => boolean;

  saveStatus: SaveIndicatorStatus;
  saveError: string | null;
  lastSavedAt: string | null;
  retrySave: () => Promise<void>;
}

const EvaluationContext = createContext<EvaluationContextValue | null>(null);

export const EvaluationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialMeta = useMemo(() => readRecoveryMetadata(), []);

  const [route, setRoute] = useState<NavRoute>(initialMeta?.activeRoute ?? 'dashboard');
  const [sessions, setSessions] = useState<EvaluationSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialMeta?.activeSessionId ?? null
  );
  const [models, setModels] = useState<VisionModelConfig[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(true);
  const [storageMode, setStorageMode] = useState('persistent-server-json');
  const [loadingInitial, setLoadingInitial] = useState(true);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [drafts, setDrafts] = useState<EvaluationDraft[]>([]);
  const [activeUploadDraftId, setActiveUploadDraftId] = useState<string | null>(
    initialMeta?.activeUploadDraftId ?? null
  );
  const [activeGenerateDraftId, setActiveGenerateDraftId] = useState<string | null>(
    initialMeta?.activeGenerateDraftId ?? null
  );

  const [saveStatus, setSaveStatus] = useState<SaveIndicatorStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Refs to prevent stale closures across async operations and route changes
  const routeRef = useRef<NavRoute>(route);
  const activeSessionIdRef = useRef<string | null>(activeSessionId);
  const draftsRef = useRef<EvaluationDraft[]>(drafts);
  const activeUploadDraftIdRef = useRef<string | null>(activeUploadDraftId);
  const activeGenerateDraftIdRef = useRef<string | null>(activeGenerateDraftId);
  const modelsRef = useRef<VisionModelConfig[]>(models);
  const settingsRef = useRef<AppSettings>(settings);

  const inFlightPipelinesRef = useRef<Set<string>>(new Set());
  const inFlightBenchmarksRef = useRef<Set<string>>(new Set());
  const dirtyDraftIdsRef = useRef<Set<string>>(new Set());
  const debounceTimersRef = useRef<Map<string, number>>(new Map());
  const isBootstrappedRef = useRef(false);

  routeRef.current = route;
  activeSessionIdRef.current = activeSessionId;
  draftsRef.current = drafts;
  activeUploadDraftIdRef.current = activeUploadDraftId;
  activeGenerateDraftIdRef.current = activeGenerateDraftId;
  modelsRef.current = models;
  settingsRef.current = settings;

  const syncRecoveryMeta = useCallback(
    (override?: {
      route?: NavRoute;
      activeSessionId?: string | null;
      activeUploadDraftId?: string | null;
      activeGenerateDraftId?: string | null;
      drafts?: EvaluationDraft[];
    }) => {
      const targetDrafts = override?.drafts ?? draftsRef.current;
      const meaningfulDrafts = targetDrafts.filter(isDraftMeaningful);

      writeRecoveryMetadata({
        activeRoute: override?.route ?? routeRef.current,
        activeSessionId:
          override?.activeSessionId !== undefined
            ? override.activeSessionId
            : activeSessionIdRef.current,
        activeUploadDraftId:
          override?.activeUploadDraftId !== undefined
            ? override.activeUploadDraftId
            : activeUploadDraftIdRef.current,
        activeGenerateDraftId:
          override?.activeGenerateDraftId !== undefined
            ? override.activeGenerateDraftId
            : activeGenerateDraftIdRef.current,
        draftSummaries: meaningfulDrafts.map(buildDraftSummary),
      });
    },
    []
  );

  const persistDraftNow = useCallback(
    async (draft: EvaluationDraft) => {
      if (!isDraftMeaningful(draft)) {
        syncRecoveryMeta();
        return;
      }

      setSaveStatus('saving');
      setSaveError(null);
      dirtyDraftIdsRef.current.add(draft.id);

      try {
        await saveDraftToIndexedDB(draft);
        syncRecoveryMeta();
        dirtyDraftIdsRef.current.delete(draft.id);
        setSaveStatus('saved');
        setLastSavedAt(new Date().toISOString());
      } catch (err) {
        console.error('Failed to persist evaluation draft:', err);
        setSaveStatus('error');
        setSaveError(
          err instanceof Error ? err.message : 'Unable to save draft locally.'
        );
      }
    },
    [syncRecoveryMeta]
  );

  const scheduleDraftSave = useCallback(
    (draft: EvaluationDraft, immediate = false) => {
      const existingTimer = debounceTimersRef.current.get(draft.id);
      if (existingTimer) {
        window.clearTimeout(existingTimer);
        debounceTimersRef.current.delete(draft.id);
      }

      if (immediate) {
        void persistDraftNow(draft);
        return;
      }

      if (isDraftMeaningful(draft)) {
        setSaveStatus('saving');
      }

      const timer = window.setTimeout(() => {
        debounceTimersRef.current.delete(draft.id);
        const latest = draftsRef.current.find((d) => d.id === draft.id) ?? draft;
        void persistDraftNow(latest);
      }, 350);

      debounceTimersRef.current.set(draft.id, timer);
    },
    [persistDraftNow]
  );

  const retrySave = useCallback(async () => {
    setSaveStatus('saving');
    setSaveError(null);
    try {
      const idsToSave =
        dirtyDraftIdsRef.current.size > 0
          ? Array.from(dirtyDraftIdsRef.current)
          : draftsRef.current.filter(isDraftMeaningful).map((d) => d.id);

      for (const id of idsToSave) {
        const draft = draftsRef.current.find((d) => d.id === id);
        if (draft && isDraftMeaningful(draft)) {
          await saveDraftToIndexedDB(draft);
          dirtyDraftIdsRef.current.delete(id);
        }
      }
      syncRecoveryMeta();
      setSaveStatus('saved');
      setLastSavedAt(new Date().toISOString());
    } catch (err) {
      setSaveStatus('error');
      setSaveError(err instanceof Error ? err.message : 'Unable to save.');
    }
  }, [syncRecoveryMeta]);

  // Bootstrap models, server sessions, and IndexedDB/localStorage drafts
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const savedMeta = readRecoveryMetadata();
        const [modelsRes, sessionsRes, recoveredDrafts] = await Promise.all([
          fetch('/api/models'),
          fetch('/api/sessions'),
          loadAllDraftsFromPersistence(savedMeta),
        ]);

        let loadedModels: VisionModelConfig[] = [];
        if (modelsRes.ok && active) {
          const mData = await modelsRes.json();
          loadedModels = mData.models || [];
          setModels(loadedModels);
          modelsRef.current = loadedModels;
          setGeminiConfigured(Boolean(mData.geminiConfigured));
        }

        let loadedSessions: EvaluationSession[] = [];
        if (sessionsRes.ok && active) {
          const sData = await sessionsRes.json();
          loadedSessions = (sData.sessions || []) as EvaluationSession[];
          setSessions(loadedSessions);
          if (sData.storageMode) setStorageMode(sData.storageMode);
        }

        if (!active) return;

        // Restore activeSessionId cleanly
        const restoredSessionId =
          savedMeta?.activeSessionId &&
          loadedSessions.some((s) => s.id === savedMeta.activeSessionId)
            ? savedMeta.activeSessionId
            : loadedSessions[0]?.id ?? null;
        setActiveSessionId(restoredSessionId);
        activeSessionIdRef.current = restoredSessionId;

        // Ensure an active upload draft & active generate draft exist in state
        const nextDrafts = [...recoveredDrafts];
        const defaultModels = getDefaultModelIds(loadedModels, settingsRef.current);

        // Normalize recovered drafts that might have empty selectedModelIds
        for (let i = 0; i < nextDrafts.length; i += 1) {
          if (nextDrafts[i].selectedModelIds.length === 0 && defaultModels.length > 0) {
            nextDrafts[i] = { ...nextDrafts[i], selectedModelIds: defaultModels };
          }
        }

        let uploadId =
          savedMeta?.activeUploadDraftId &&
          nextDrafts.some(
            (d) => d.id === savedMeta.activeUploadDraftId && d.mode === 'upload'
          )
            ? savedMeta.activeUploadDraftId
            : nextDrafts.find((d) => d.mode === 'upload' && d.status !== 'completed')
                ?.id ??
              nextDrafts.find((d) => d.mode === 'upload')?.id ??
              null;

        if (!uploadId) {
          const freshUpload = createEmptyDraft('upload', loadedModels, settingsRef.current);
          nextDrafts.unshift(freshUpload);
          uploadId = freshUpload.id;
        }

        let generateId =
          savedMeta?.activeGenerateDraftId &&
          nextDrafts.some(
            (d) => d.id === savedMeta.activeGenerateDraftId && d.mode === 'generate'
          )
            ? savedMeta.activeGenerateDraftId
            : nextDrafts.find((d) => d.mode === 'generate' && d.status !== 'completed')
                ?.id ??
              nextDrafts.find((d) => d.mode === 'generate')?.id ??
              null;

        if (!generateId) {
          const freshGen = createEmptyDraft('generate', loadedModels, settingsRef.current);
          nextDrafts.unshift(freshGen);
          generateId = freshGen.id;
        }

        draftsRef.current = nextDrafts;
        setDrafts(nextDrafts);
        activeUploadDraftIdRef.current = uploadId;
        setActiveUploadDraftId(uploadId);
        activeGenerateDraftIdRef.current = generateId;
        setActiveGenerateDraftId(generateId);

        if (nextDrafts.some(isDraftMeaningful)) {
          setSaveStatus('saved');
        }

        isBootstrappedRef.current = true;
        syncRecoveryMeta({
          route: savedMeta?.activeRoute ?? routeRef.current,
          activeSessionId: restoredSessionId,
          activeUploadDraftId: uploadId,
          activeGenerateDraftId: generateId,
          drafts: nextDrafts,
        });
      } catch (err) {
        console.error('Failed to load initial app data:', err);
      } finally {
        if (active) setLoadingInitial(false);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [syncRecoveryMeta]);

  const navigate = useCallback(
    (nextRoute: NavRoute) => {
      setRoute(nextRoute);
      routeRef.current = nextRoute;
      if (isBootstrappedRef.current) {
        try {
          syncRecoveryMeta({ route: nextRoute });
        } catch {
          // ignore localStorage errors
        }
      }
    },
    [syncRecoveryMeta]
  );

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    settingsRef.current = next;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const openSession = useCallback(
    (sessionId: string) => {
      setActiveSessionId(sessionId);
      activeSessionIdRef.current = sessionId;
      navigate('compare-models');
    },
    [navigate]
  );

  const updateSession = useCallback(async (updated: EvaluationSession) => {
    setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setSaveStatus('saving');
    try {
      const resp = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!resp.ok) {
        throw new Error('Failed to persist updated session on server.');
      }
      setSaveStatus('saved');
      setLastSavedAt(new Date().toISOString());
    } catch (err) {
      console.error('Failed to persist updated session:', err);
      setSaveStatus('error');
      setSaveError(err instanceof Error ? err.message : 'Unable to save.');
    }
  }, []);

  const deleteSession = useCallback(async (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionIdRef.current === sessionId) {
      setActiveSessionId(null);
      activeSessionIdRef.current = null;
    }
    syncRecoveryMeta({ activeSessionId: activeSessionIdRef.current });
    try {
      await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  }, [syncRecoveryMeta]);

  const clearAllSessions = useCallback(async () => {
    setSessions([]);
    setActiveSessionId(null);
    activeSessionIdRef.current = null;
    syncRecoveryMeta({ activeSessionId: null });
    try {
      await fetch('/api/sessions', { method: 'DELETE' });
    } catch (err) {
      console.error('Failed to clear sessions:', err);
    }
  }, [syncRecoveryMeta]);

  const updateDraft = useCallback(
    (
      draftId: string,
      updater: (prev: EvaluationDraft) => EvaluationDraft,
      options?: { immediate?: boolean }
    ) => {
      let updatedDraft: EvaluationDraft | null = null;
      const nextDrafts = draftsRef.current.map((d) => {
        if (d.id !== draftId) return d;
        const next = updater(d);
        updatedDraft = {
          ...next,
          updatedAt: new Date().toISOString(),
          hasImage: next.hasImage || Boolean(next.imageDataUrl),
        };
        return updatedDraft;
      });

      if (!updatedDraft) return;

      draftsRef.current = nextDrafts;
      setDrafts(nextDrafts);
      scheduleDraftSave(updatedDraft, options?.immediate ?? false);
    },
    [scheduleDraftSave]
  );

  const startNewDraft = useCallback(
    (mode: EvaluationDraftMode, navigateToWorkflow = true): EvaluationDraft => {
      const newDraft = createEmptyDraft(mode, modelsRef.current, settingsRef.current);
      const nextDrafts = [newDraft, ...draftsRef.current];
      draftsRef.current = nextDrafts;
      setDrafts(nextDrafts);

      if (mode === 'upload') {
        activeUploadDraftIdRef.current = newDraft.id;
        setActiveUploadDraftId(newDraft.id);
      } else {
        activeGenerateDraftIdRef.current = newDraft.id;
        setActiveGenerateDraftId(newDraft.id);
      }

      if (navigateToWorkflow) {
        navigate(mode === 'upload' ? 'upload-image' : 'generate-test');
      } else {
        syncRecoveryMeta({ drafts: nextDrafts });
      }
      return newDraft;
    },
    [navigate, syncRecoveryMeta]
  );

  const resumeDraft = useCallback(
    (draftId: string) => {
      const target = draftsRef.current.find((d) => d.id === draftId);
      if (!target) return;

      if (target.mode === 'upload') {
        activeUploadDraftIdRef.current = target.id;
        setActiveUploadDraftId(target.id);
        navigate('upload-image');
      } else {
        activeGenerateDraftIdRef.current = target.id;
        setActiveGenerateDraftId(target.id);
        navigate('generate-test');
      }
    },
    [navigate]
  );

  const discardDraft = useCallback(
    async (draftId: string) => {
      const target = draftsRef.current.find((d) => d.id === draftId);
      const filtered = draftsRef.current.filter((d) => d.id !== draftId);

      let nextUploadId = activeUploadDraftIdRef.current;
      let nextGenerateId = activeGenerateDraftIdRef.current;

      if (target?.mode === 'upload' && nextUploadId === draftId) {
        const replacement = filtered.find((d) => d.mode === 'upload');
        if (replacement) {
          nextUploadId = replacement.id;
        } else {
          const fresh = createEmptyDraft('upload', modelsRef.current, settingsRef.current);
          filtered.unshift(fresh);
          nextUploadId = fresh.id;
        }
      } else if (target?.mode === 'generate' && nextGenerateId === draftId) {
        const replacement = filtered.find((d) => d.mode === 'generate');
        if (replacement) {
          nextGenerateId = replacement.id;
        } else {
          const fresh = createEmptyDraft('generate', modelsRef.current, settingsRef.current);
          filtered.unshift(fresh);
          nextGenerateId = fresh.id;
        }
      }

      draftsRef.current = filtered;
      setDrafts(filtered);
      activeUploadDraftIdRef.current = nextUploadId;
      setActiveUploadDraftId(nextUploadId);
      activeGenerateDraftIdRef.current = nextGenerateId;
      setActiveGenerateDraftId(nextGenerateId);

      await deleteDraftFromIndexedDB(draftId);
      syncRecoveryMeta({
        activeUploadDraftId: nextUploadId,
        activeGenerateDraftId: nextGenerateId,
        drafts: filtered,
      });
    },
    [syncRecoveryMeta]
  );

  const startAutomatedPipeline = useCallback(
    async (draftId: string, options?: { force?: boolean }) => {
      if (inFlightPipelinesRef.current.has(draftId)) {
        return;
      }

      const initialDraft = draftsRef.current.find((d) => d.id === draftId);
      if (!initialDraft || !initialDraft.imageDataUrl) return;

      if (
        !options?.force &&
        initialDraft.prepStage === 6 &&
        initialDraft.questions.length > 0 &&
        !initialDraft.pipelineError
      ) {
        return;
      }

      inFlightPipelinesRef.current.add(draftId);
      const dataUrl = initialDraft.imageDataUrl;
      const mime = initialDraft.imageMimeType;

      try {
        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            status: 'analyzing',
            prepStage: 1,
            pipelineError: '',
            evalError: '',
            inventory: null,
            questions: [],
            activeQuestionId: null,
            completedSessionId: null,
          }),
          { immediate: true }
        );

        const analyzeResp = await fetch('/api/pipeline/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageDataUrl: dataUrl, mimeType: mime }),
        });
        const analyzeData = await analyzeResp.json();
        if (!analyzeResp.ok) {
          throw new Error(analyzeData.error || 'Failed during image analysis stage.');
        }
        const sceneInv: SceneInventory = analyzeData.inventory;

        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            inventory: sceneInv,
            status: 'generating_questions',
            prepStage: 2,
          }),
          { immediate: true }
        );

        const genResp = await fetch('/api/pipeline/generate-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: dataUrl,
            mimeType: mime,
            inventory: sceneInv,
          }),
        });
        const genData = await genResp.json();
        if (!genResp.ok) {
          throw new Error(
            genData.error || 'Failed during question and candidate answer generation.'
          );
        }

        const candidates = genData.candidates || [];
        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            status: 'establishing_answers',
            prepStage: 3,
          }),
          { immediate: true }
        );

        if (candidates.length === 0) {
          throw new Error('No reliable visual questions could be generated from this image.');
        }

        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            status: 'verifying',
            prepStage: 4,
          }),
          { immediate: true }
        );

        const verifyResp = await fetch('/api/pipeline/verify-answers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: dataUrl,
            mimeType: mime,
            inventory: sceneInv,
            candidates,
          }),
        });
        const verifyData = await verifyResp.json();
        if (!verifyResp.ok) {
          throw new Error(verifyData.error || 'Failed during independent answer verification.');
        }

        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            prepStage: 5,
          }),
          { immediate: true }
        );

        const verifiedQuestions: TestQuestion[] = (verifyData.verifiedQuestions || []).map(
          (vq: TestQuestion) => ({
            ...vq,
            excluded: false,
          })
        );

        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            questions: verifiedQuestions,
            activeQuestionId: verifiedQuestions[0]?.id ?? null,
            prepStage: 6,
            status: 'ready',
            pipelineError: '',
          }),
          { immediate: true }
        );
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Automated preparation pipeline encountered an error.';
        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            prepStage: 0,
            status: 'error',
            pipelineError: message,
          }),
          { immediate: true }
        );
      } finally {
        inFlightPipelinesRef.current.delete(draftId);
      }
    },
    [updateDraft]
  );

  const setUploadedImageForDraft = useCallback(
    (
      draftId: string,
      imageDataUrl: string,
      imageMimeType: string,
      sessionTitle: string
    ) => {
      updateDraft(
        draftId,
        (prev) => ({
          ...prev,
          title: sessionTitle,
          imageDataUrl,
          imageMimeType,
          hasImage: true,
          imageMissingOnRecover: false,
          status: 'image_uploaded',
          prepStage: 0,
          pipelineError: '',
          evalError: '',
          inventory: null,
          questions: [],
          activeQuestionId: null,
          completedSessionId: null,
        }),
        { immediate: true }
      );

      void startAutomatedPipeline(draftId, { force: true });
    },
    [startAutomatedPipeline, updateDraft]
  );

  const reattachImageToRecoveredDraft = useCallback(
    (
      draftId: string,
      imageDataUrl: string,
      imageMimeType: string,
      reRunPipeline: boolean
    ) => {
      const target = draftsRef.current.find((d) => d.id === draftId);
      const hasExistingQuestions = Boolean(target && target.questions.length > 0);
      const shouldKeepQuestions = !reRunPipeline && hasExistingQuestions;

      updateDraft(
        draftId,
        (prev) => ({
          ...prev,
          imageDataUrl,
          imageMimeType,
          hasImage: true,
          imageMissingOnRecover: false,
          pipelineError: '',
          status: shouldKeepQuestions ? 'ready' : 'image_uploaded',
          prepStage: shouldKeepQuestions ? 6 : prev.prepStage,
        }),
        { immediate: true }
      );

      if (!shouldKeepQuestions) {
        void startAutomatedPipeline(draftId, { force: true });
      }
    },
    [startAutomatedPipeline, updateDraft]
  );

  const generateSceneForDraft = useCallback(
    (
      draftId: string,
      nextCategory?: ImageCategory,
      nextTask?: VisualTaskType,
      nextDifficulty?: DifficultyLevel
    ) => {
      const current = draftsRef.current.find((d) => d.id === draftId);
      if (!current) return;

      const cat = nextCategory ?? current.category;
      const task = nextTask ?? current.primaryTask;
      const diff = nextDifficulty ?? current.difficulty;

      const bundle = generateProgrammaticTest(cat, task, diff, Date.now());
      updateDraft(
        draftId,
        (prev) => ({
          ...prev,
          category: cat,
          primaryTask: task,
          difficulty: diff,
          title: bundle.title,
          imageDataUrl: bundle.imageDataUrl,
          imageMimeType: bundle.imageMimeType,
          hasImage: true,
          imageMissingOnRecover: false,
          sceneSummary: bundle.sceneSummary,
          questions: bundle.questions,
          activeQuestionId: bundle.questions[0]?.id ?? null,
          evalError: '',
          pipelineError: '',
          status: 'ready',
          prepStage: 6,
          completedSessionId: null,
        }),
        { immediate: true }
      );
    },
    [updateDraft]
  );

  const ensureGenerateDraftInitialized = useCallback(
    (draftId: string) => {
      const current = draftsRef.current.find((d) => d.id === draftId);
      if (!current) return;
      if (
        !current.imageDataUrl &&
        !current.hasImage &&
        current.questions.length === 0 &&
        current.status === 'idle'
      ) {
        generateSceneForDraft(draftId);
      }
    },
    [generateSceneForDraft]
  );

  const runDraftBenchmark = useCallback(
    async (draftId: string) => {
      if (inFlightBenchmarksRef.current.has(draftId)) {
        return;
      }

      const draft = draftsRef.current.find((d) => d.id === draftId);
      if (!draft || !draft.imageDataUrl) return;

      const activeQuestions =
        draft.mode === 'upload'
          ? draft.questions.filter((q) => !q.excluded)
          : draft.questions;

      if (activeQuestions.length === 0 || draft.selectedModelIds.length === 0) return;

      if (
        draft.mode === 'upload' &&
        activeQuestions.some(
          (q) => !q.groundTruthConfirmed || q.groundTruthSource === 'ai_proposed'
        )
      ) {
        return;
      }

      inFlightBenchmarksRef.current.add(draftId);
      const currentModels = modelsRef.current;
      const currentSettings = settingsRef.current;

      updateDraft(
        draftId,
        (prev) => ({
          ...prev,
          status: 'running_benchmark',
          evalError: '',
        }),
        { immediate: true }
      );

      try {
        const payloadQuestions = activeQuestions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          taskType: q.taskType,
          ...(draft.selectedModelIds.some(
            (id) => currentModels.find((m) => m.id === id)?.isDemo
          )
            ? { referenceHintForDemoOnly: q.groundTruth }
            : {}),
        }));

        const resp = await fetch('/api/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: draft.imageDataUrl,
            mimeType: draft.imageMimeType,
            questions: payloadQuestions,
            modelIds: draft.selectedModelIds,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Model evaluation failed.');
        }

        const rawByQuestionId = new Map<string, ModelRawResponse[]>();
        for (const item of data.results || []) {
          rawByQuestionId.set(item.questionId, item.responses || []);
        }

        const evaluations: QuestionEvaluation[] = activeQuestions.map((q) => {
          const rawResponses = rawByQuestionId.get(q.id) || [];
          return {
            question: q,
            results: rawResponses.map((raw) =>
              verifyModelResponse(q, raw, currentSettings.numericTolerance)
            ),
          };
        });

        const hasDemoModel = draft.selectedModelIds.some(
          (id) => currentModels.find((m) => m.id === id)?.isDemo
        );

        const session: EvaluationSession = {
          id: `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title:
            draft.title.trim() ||
            (draft.mode === 'upload'
              ? 'Automated Image Benchmark'
              : `${draft.category} (${draft.difficulty})`),
          createdAt: new Date().toISOString(),
          sourceType: draft.mode === 'upload' ? 'uploaded' : 'generated',
          category: draft.mode === 'upload' ? 'Custom Upload' : draft.category,
          imageDataUrl: draft.imageDataUrl,
          imageMimeType: draft.imageMimeType,
          selectedModelIds: draft.selectedModelIds,
          isDemoSession: hasDemoModel,
          evaluations,
          sceneInventory: draft.inventory ?? undefined,
          notes:
            draft.mode === 'upload'
              ? draft.inventory?.sceneSummary
              : draft.sceneSummary || undefined,
        };

        const saveResp = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(session),
        });
        if (!saveResp.ok) {
          throw new Error('Evaluation completed, but failed to persist session on server.');
        }

        setSessions((prev) => [session, ...prev]);
        setActiveSessionId(session.id);
        activeSessionIdRef.current = session.id;

        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            status: 'completed',
            completedSessionId: session.id,
            evalError: '',
          }),
          { immediate: true }
        );

        // Navigate to Compare Models if the user is still viewing one of the evaluation builders
        if (
          routeRef.current === 'upload-image' ||
          routeRef.current === 'generate-test'
        ) {
          navigate('compare-models');
        } else {
          syncRecoveryMeta({ activeSessionId: session.id });
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to execute model evaluation.';
        updateDraft(
          draftId,
          (prev) => ({
            ...prev,
            status: 'ready',
            evalError: msg,
          }),
          { immediate: true }
        );
      } finally {
        inFlightBenchmarksRef.current.delete(draftId);
      }
    },
    [navigate, syncRecoveryMeta, updateDraft]
  );

  const isPipelineInFlight = useCallback(
    (draftId: string) => inFlightPipelinesRef.current.has(draftId),
    []
  );

  const isBenchmarkInFlight = useCallback(
    (draftId: string) => inFlightBenchmarksRef.current.has(draftId),
    []
  );

  const activeUploadDraft = useMemo(() => {
    const found = drafts.find(
      (d) => d.id === activeUploadDraftId && d.mode === 'upload'
    );
    if (found) return found;
    const fallback = drafts.find((d) => d.mode === 'upload');
    return fallback ?? createEmptyDraft('upload', models, settings);
  }, [activeUploadDraftId, drafts, models, settings]);

  const activeGenerateDraft = useMemo(() => {
    const found = drafts.find(
      (d) => d.id === activeGenerateDraftId && d.mode === 'generate'
    );
    if (found) return found;
    const fallback = drafts.find((d) => d.mode === 'generate');
    return fallback ?? createEmptyDraft('generate', models, settings);
  }, [activeGenerateDraftId, drafts, models, settings]);

  const unfinishedDrafts = useMemo(
    () =>
      drafts.filter(
        (d) => d.status !== 'completed' && isDraftMeaningful(d)
      ),
    [drafts]
  );

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null,
    [sessions, activeSessionId]
  );

  const value = useMemo<EvaluationContextValue>(
    () => ({
      route,
      navigate,
      loadingInitial,
      models,
      geminiConfigured,
      storageMode,
      settings,
      updateSettings,
      sessions,
      activeSessionId,
      activeSession,
      openSession,
      updateSession,
      deleteSession,
      clearAllSessions,
      drafts,
      unfinishedDrafts,
      activeUploadDraft,
      activeGenerateDraft,
      startNewDraft,
      resumeDraft,
      discardDraft,
      updateDraft,
      setUploadedImageForDraft,
      reattachImageToRecoveredDraft,
      startAutomatedPipeline,
      generateSceneForDraft,
      ensureGenerateDraftInitialized,
      runDraftBenchmark,
      isPipelineInFlight,
      isBenchmarkInFlight,
      saveStatus,
      saveError,
      lastSavedAt,
      retrySave,
    }),
    [
      route,
      navigate,
      loadingInitial,
      models,
      geminiConfigured,
      storageMode,
      settings,
      updateSettings,
      sessions,
      activeSessionId,
      activeSession,
      openSession,
      updateSession,
      deleteSession,
      clearAllSessions,
      drafts,
      unfinishedDrafts,
      activeUploadDraft,
      activeGenerateDraft,
      startNewDraft,
      resumeDraft,
      discardDraft,
      updateDraft,
      setUploadedImageForDraft,
      reattachImageToRecoveredDraft,
      startAutomatedPipeline,
      generateSceneForDraft,
      ensureGenerateDraftInitialized,
      runDraftBenchmark,
      isPipelineInFlight,
      isBenchmarkInFlight,
      saveStatus,
      saveError,
      lastSavedAt,
      retrySave,
    ]
  );

  return (
    <EvaluationContext.Provider value={value}>{children}</EvaluationContext.Provider>
  );
};

export function useEvaluation(): EvaluationContextValue {
  const ctx = useContext(EvaluationContext);
  if (!ctx) {
    throw new Error('useEvaluation must be used inside EvaluationProvider');
  }
  return ctx;
}
