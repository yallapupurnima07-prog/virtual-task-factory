import type {
  DraftSummaryMeta,
  EvaluationDraft,
  NavRoute,
  RecoveryMetadata,
} from '../types';

const DB_NAME = 'vtf_persistence_db';
const DB_VERSION = 1;
const STORE_DRAFTS = 'draft_payloads';
const STORE_IMAGES = 'draft_images';

export const RECOVERY_META_KEY = 'vtf_recovery_meta_v1';

const VALID_ROUTES: NavRoute[] = [
  'dashboard',
  'new-evaluation',
  'upload-image',
  'generate-test',
  'compare-models',
  'history',
  'settings',
];

interface StoredImageRecord {
  draftId: string;
  imageDataUrl: string;
  imageMimeType: string;
  updatedAt: string;
}

type StoredDraftPayload = Omit<EvaluationDraft, 'imageDataUrl' | 'imageMissingOnRecover'>;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
        db.createObjectStore(STORE_DRAFTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_IMAGES)) {
        db.createObjectStore(STORE_IMAGES, { keyPath: 'draftId' });
      }
    };

    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB.'));
    };

    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB open request was blocked.'));
    };
  });

  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB operation failed.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

export function buildDraftSummary(draft: EvaluationDraft): DraftSummaryMeta {
  return {
    id: draft.id,
    mode: draft.mode,
    title: draft.title,
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt,
    status: draft.status,
    prepStage: draft.prepStage,
    questionCount: draft.questions.filter((q) => !q.excluded).length,
    hasImage: draft.hasImage || Boolean(draft.imageDataUrl),
    completedSessionId: draft.completedSessionId,
  };
}

export function readRecoveryMetadata(): RecoveryMetadata | null {
  try {
    const raw = window.localStorage.getItem(RECOVERY_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RecoveryMetadata>;
    const activeRoute = VALID_ROUTES.includes(parsed.activeRoute as NavRoute)
      ? (parsed.activeRoute as NavRoute)
      : 'dashboard';
    return {
      activeRoute,
      activeSessionId: typeof parsed.activeSessionId === 'string' ? parsed.activeSessionId : null,
      activeUploadDraftId:
        typeof parsed.activeUploadDraftId === 'string' ? parsed.activeUploadDraftId : null,
      activeGenerateDraftId:
        typeof parsed.activeGenerateDraftId === 'string' ? parsed.activeGenerateDraftId : null,
      draftSummaries: Array.isArray(parsed.draftSummaries) ? parsed.draftSummaries : [],
    };
  } catch {
    return null;
  }
}

export function writeRecoveryMetadata(meta: RecoveryMetadata): void {
  // Never store base64 image data or credentials in localStorage; keep only lightweight metadata.
  const sanitizedSummaries: DraftSummaryMeta[] = meta.draftSummaries.map((s) => ({
    id: s.id,
    mode: s.mode,
    title: s.title,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    status: s.status,
    prepStage: s.prepStage,
    questionCount: s.questionCount,
    hasImage: Boolean(s.hasImage),
    completedSessionId: s.completedSessionId ?? null,
  }));

  const payload: RecoveryMetadata = {
    activeRoute: meta.activeRoute,
    activeSessionId: meta.activeSessionId,
    activeUploadDraftId: meta.activeUploadDraftId,
    activeGenerateDraftId: meta.activeGenerateDraftId,
    draftSummaries: sanitizedSummaries,
  };

  window.localStorage.setItem(RECOVERY_META_KEY, JSON.stringify(payload));
}

export async function saveDraftToIndexedDB(draft: EvaluationDraft): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_DRAFTS, STORE_IMAGES], 'readwrite');
  const draftStore = tx.objectStore(STORE_DRAFTS);
  const imageStore = tx.objectStore(STORE_IMAGES);

  const { imageDataUrl, imageMissingOnRecover: _omit, ...rest } = draft;
  const payload: StoredDraftPayload = {
    ...rest,
    hasImage: draft.hasImage || Boolean(imageDataUrl),
  };

  draftStore.put(payload);

  if (imageDataUrl) {
    const imgRecord: StoredImageRecord = {
      draftId: draft.id,
      imageDataUrl,
      imageMimeType: draft.imageMimeType,
      updatedAt: draft.updatedAt,
    };
    imageStore.put(imgRecord);
  } else if (!draft.hasImage) {
    imageStore.delete(draft.id);
  }

  await transactionDone(tx);
}

export async function deleteDraftFromIndexedDB(draftId: string): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction([STORE_DRAFTS, STORE_IMAGES], 'readwrite');
    tx.objectStore(STORE_DRAFTS).delete(draftId);
    tx.objectStore(STORE_IMAGES).delete(draftId);
    await transactionDone(tx);
  } catch (err) {
    console.warn('Failed to delete draft from IndexedDB:', err);
  }
}

export async function loadAllDraftsFromPersistence(
  meta: RecoveryMetadata | null
): Promise<EvaluationDraft[]> {
  let payloads: StoredDraftPayload[] = [];
  const imagesById = new Map<string, StoredImageRecord>();

  try {
    const db = await openDatabase();
    const tx = db.transaction([STORE_DRAFTS, STORE_IMAGES], 'readonly');
    const [rawDrafts, rawImages] = await Promise.all([
      requestToPromise<StoredDraftPayload[]>(tx.objectStore(STORE_DRAFTS).getAll()),
      requestToPromise<StoredImageRecord[]>(tx.objectStore(STORE_IMAGES).getAll()),
    ]);
    payloads = Array.isArray(rawDrafts) ? rawDrafts : [];
    for (const img of Array.isArray(rawImages) ? rawImages : []) {
      imagesById.set(img.draftId, img);
    }
  } catch (err) {
    console.warn('Could not load drafts from IndexedDB; attempting metadata recovery:', err);
  }

  const byId = new Map<string, EvaluationDraft>();

  for (const p of payloads) {
    const imgRec = imagesById.get(p.id);
    const hasImage = Boolean(p.hasImage);
    const recoveredUrl = imgRec?.imageDataUrl ?? '';
    const missingImage = hasImage && !recoveredUrl;

    const normalizedStatus = normalizeInterruptedStatus(p);

    byId.set(p.id, {
      ...p,
      status: normalizedStatus.status,
      prepStage: normalizedStatus.prepStage,
      pipelineError: normalizedStatus.pipelineError,
      evalError: normalizedStatus.evalError,
      imageDataUrl: recoveredUrl,
      imageMimeType: imgRec?.imageMimeType || p.imageMimeType || 'image/png',
      imageMissingOnRecover: missingImage,
    });
  }

  // Reconstruct placeholder metadata entries if localStorage knows about a draft whose IndexedDB payload was evicted
  if (meta?.draftSummaries) {
    for (const summary of meta.draftSummaries) {
      if (!byId.has(summary.id)) {
        const imgRec = imagesById.get(summary.id);
        const recoveredUrl = imgRec?.imageDataUrl ?? '';
        const missingImage = summary.hasImage && !recoveredUrl;
        byId.set(summary.id, {
          id: summary.id,
          mode: summary.mode,
          title: summary.title,
          createdAt: summary.createdAt,
          updatedAt: summary.updatedAt,
          status:
            summary.status === 'analyzing' ||
            summary.status === 'generating_questions' ||
            summary.status === 'establishing_answers' ||
            summary.status === 'verifying' ||
            summary.status === 'running_benchmark'
              ? 'error'
              : summary.status,
          hasImage: summary.hasImage,
          imageMissingOnRecover: missingImage,
          imageDataUrl: recoveredUrl,
          imageMimeType: imgRec?.imageMimeType || 'image/png',
          prepStage: summary.prepStage,
          pipelineError: missingImage
            ? 'Your saved evaluation metadata was recovered, but the local image cache was cleared. Re-upload the image to continue.'
            : '',
          evalError: '',
          inventory: null,
          category: 'Supermarket and retail',
          primaryTask: 'Object counting',
          difficulty: 'Medium',
          sceneSummary: '',
          questions: [],
          activeQuestionId: null,
          selectedModelIds: [],
          completedSessionId: summary.completedSessionId ?? null,
        });
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

function normalizeInterruptedStatus(p: StoredDraftPayload): {
  status: EvaluationDraft['status'];
  prepStage: number;
  pipelineError: string;
  evalError: string;
} {
  if (
    p.status === 'analyzing' ||
    p.status === 'generating_questions' ||
    p.status === 'establishing_answers' ||
    p.status === 'verifying'
  ) {
    return {
      status: 'error',
      prepStage: 0,
      pipelineError:
        p.pipelineError ||
        'Preparation was interrupted when the page closed or reloaded. Click Retry Pipeline to continue.',
      evalError: p.evalError || '',
    };
  }
  if (p.status === 'running_benchmark') {
    const canBeReady = p.questions && p.questions.length > 0;
    return {
      status: canBeReady ? 'ready' : 'error',
      prepStage: p.mode === 'upload' && canBeReady ? 6 : p.prepStage,
      pipelineError: p.pipelineError || '',
      evalError:
        p.evalError ||
        'Benchmark run was interrupted by a page reload. Your image and questions are preserved—click Run Evaluation to execute.',
    };
  }
  return {
    status: p.status,
    prepStage: p.prepStage,
    pipelineError: p.pipelineError || '',
    evalError: p.evalError || '',
  };
}
