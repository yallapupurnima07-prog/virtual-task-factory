export type ImageCategory =
  | 'Supermarket and retail'
  | 'Agriculture'
  | 'Traffic and transportation'
  | 'Industrial environments'
  | 'Everyday objects'
  | 'Charts and diagrams';

export type VisualTaskType =
  | 'Object counting'
  | 'Object identification'
  | 'Scene understanding'
  | 'Text recognition (OCR)'
  | 'Spatial reasoning';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export type VerificationMethod = 'exact' | 'normalized' | 'numerical' | 'human_review';

export type VerificationStatus = 'correct' | 'incorrect' | 'needs_review';

export type EvaluationOrigin = 'verified_ground_truth' | 'human_reviewed' | 'demo_result';

export type GroundTruthSource =
  | 'programmatic_metadata'
  | 'independently_verified'
  | 'human_confirmed'
  | 'ai_proposed'
  | 'user_verified';

export type GroundTruthConfidence = 'High' | 'Medium' | 'Low';

export type ErrorType =
  | 'None'
  | 'Counting Error'
  | 'OCR Mismatch'
  | 'Spatial Confusion'
  | 'Misclassification'
  | 'Hallucination'
  | 'Ambiguous Format'
  | 'Model Error';

export interface EvidenceRegion {
  x: number; // 0..1000 normalized
  y: number; // 0..1000 normalized
  width: number; // 0..1000 normalized
  height: number; // 0..1000 normalized
  label?: string;
}

export interface SceneInventoryObject {
  label: string;
  count: number;
  certainty: 'high' | 'medium' | 'low';
  bbox?: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0..1000
}

export interface SceneInventoryText {
  text: string;
  location: string;
  legibility: 'clear' | 'partial' | 'blurry';
  bbox?: [number, number, number, number];
}

export interface SceneInventorySpatial {
  description: string;
  certainty: 'high' | 'medium' | 'low';
}

export interface SceneInventory {
  sceneSummary: string;
  objects: SceneInventoryObject[];
  visibleText: SceneInventoryText[];
  spatialRelations: SceneInventorySpatial[];
}

export interface TestQuestion {
  id: string;
  prompt: string;
  groundTruth: string;
  groundTruthConfirmed: boolean;
  groundTruthSource: GroundTruthSource;
  confidence?: GroundTruthConfidence;
  supportingEvidence?: string;
  verificationNote?: string;
  blindVerifierAnswer?: string;
  blindVerifierReasoning?: string;
  flaggedForReview?: boolean;
  excluded?: boolean;
  taskType: VisualTaskType;
  difficulty: DifficultyLevel;
  verificationMethod: VerificationMethod;
  evidenceRegions?: EvidenceRegion[];
  numericTolerance?: number;
  draftHint?: string;
}

export interface VisionModelConfig {
  id: string;
  name: string;
  provider: string;
  modelId: string;
  thinkingLevel?: 'LOW' | 'HIGH';
  description: string;
  isDemo: boolean;
  available: boolean;
  unavailableReason?: string;
}

export interface ModelRawResponse {
  modelId: string;
  modelName: string;
  provider: string;
  isDemo: boolean;
  answer: string;
  reasoning: string;
  latencyMs: number;
  error?: string;
}

export interface ModelQuestionResult {
  modelId: string;
  modelName: string;
  provider: string;
  isDemo: boolean;
  rawAnswer: string;
  reasoning: string;
  latencyMs: number;
  status: VerificationStatus;
  errorType: ErrorType;
  mismatchExplanation: string;
  verificationMethodUsed: VerificationMethod;
  resultOrigin: EvaluationOrigin;
  reviewedByHuman?: boolean;
  humanReviewNote?: string;
  error?: string;
}

export interface QuestionEvaluation {
  question: TestQuestion;
  results: ModelQuestionResult[];
}

export interface EvaluationSession {
  id: string;
  title: string;
  createdAt: string;
  sourceType: 'uploaded' | 'generated';
  category: ImageCategory | 'Custom Upload';
  imageDataUrl: string;
  imageMimeType: string;
  selectedModelIds: string[];
  isDemoSession: boolean;
  evaluations: QuestionEvaluation[];
  sceneInventory?: SceneInventory;
  notes?: string;
}

export interface AppSettings {
  defaultVerificationMethod: VerificationMethod;
  numericTolerance: number;
  allowDemoFallback: boolean;
  defaultModelIds: string[];
}

export type NavRoute =
  | 'dashboard'
  | 'new-evaluation'
  | 'upload-image'
  | 'generate-test'
  | 'compare-models'
  | 'history'
  | 'settings';

export type EvaluationDraftMode = 'upload' | 'generate';

export type EvaluationDraftStatus =
  | 'idle'
  | 'image_uploaded'
  | 'analyzing'
  | 'generating_questions'
  | 'establishing_answers'
  | 'verifying'
  | 'ready'
  | 'running_benchmark'
  | 'completed'
  | 'error';

export interface EvaluationDraft {
  id: string;
  mode: EvaluationDraftMode;
  title: string;
  createdAt: string;
  updatedAt: string;
  status: EvaluationDraftStatus;
  hasImage: boolean;
  imageMissingOnRecover?: boolean;
  imageDataUrl: string;
  imageMimeType: string;
  prepStage: number; // 0 = idle, 1..5 = processing, 6 = ready
  pipelineError: string;
  evalError: string;
  inventory: SceneInventory | null;
  category: ImageCategory;
  primaryTask: VisualTaskType;
  difficulty: DifficultyLevel;
  sceneSummary: string;
  questions: TestQuestion[];
  activeQuestionId: string | null;
  selectedModelIds: string[];
  completedSessionId: string | null;
}

export interface DraftSummaryMeta {
  id: string;
  mode: EvaluationDraftMode;
  title: string;
  createdAt: string;
  updatedAt: string;
  status: EvaluationDraftStatus;
  prepStage: number;
  questionCount: number;
  hasImage: boolean;
  completedSessionId: string | null;
}

export interface RecoveryMetadata {
  activeRoute: NavRoute;
  activeSessionId: string | null;
  activeUploadDraftId: string | null;
  activeGenerateDraftId: string | null;
  draftSummaries: DraftSummaryMeta[];
}

export type SaveIndicatorStatus = 'idle' | 'saving' | 'saved' | 'error';

