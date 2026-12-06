import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { isGeminiConfigured, type ServerVisionModel } from './models.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0 || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets or use Automated Test Generation / Demo Mode.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

function normalizeForComparison(input: string): string {
  const numberWords: Record<string, string> = {
    zero: '0',
    one: '1',
    two: '2',
    three: '3',
    four: '4',
    five: '5',
    six: '6',
    seven: '7',
    eight: '8',
    nine: '9',
    ten: '10',
    eleven: '11',
    twelve: '12',
  };
  return input
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9.%$+\-/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w && !['a', 'an', 'the', 'is', 'are', 'there', 'it'].includes(w))
    .map((w) => numberWords[w] ?? w)
    .join(' ')
    .trim();
}

function extractNumeric(input: string): number | null {
  const m = normalizeForComparison(input).match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function bboxToEvidenceRegion(
  bbox?: number[],
  label?: string
): { x: number; y: number; width: number; height: number; label?: string } | undefined {
  if (!Array.isArray(bbox) || bbox.length !== 4) return undefined;
  const [ymin, xmin, ymax, xmax] = bbox.map((v) => Math.max(0, Math.min(1000, Number(v) || 0)));
  const width = Math.max(10, xmax - xmin);
  const height = Math.max(10, ymax - ymin);
  if (width <= 0 || height <= 0) return undefined;
  return {
    x: Math.round(xmin),
    y: Math.round(ymin),
    width: Math.round(width),
    height: Math.round(height),
    label,
  };
}

export interface AnalyzedSceneInventory {
  sceneSummary: string;
  objects: Array<{
    label: string;
    count: number;
    certainty: 'high' | 'medium' | 'low';
    bbox?: [number, number, number, number];
  }>;
  visibleText: Array<{
    text: string;
    location: string;
    legibility: 'clear' | 'partial' | 'blurry';
    bbox?: [number, number, number, number];
  }>;
  spatialRelations: Array<{
    description: string;
    certainty: 'high' | 'medium' | 'low';
  }>;
}

/**
 * Stage 1: Analyze uploaded image into structured visual inventory (objects, text, counts, spatial relations)
 */
export async function analyzeUploadedImage(
  imageBase64: string,
  mimeType: string
): Promise<AnalyzedSceneInventory> {
  const ai = getAiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          {
            text:
              'Perform a detailed visual inventory of this image. Identify: (1) concise sceneSummary, (2) distinct countable objects with count, certainty (high/medium/low), and normalized [ymin, xmin, ymax, xmax] bounding box (0-1000), (3) visible readable text items with exact text, location, legibility (clear/partial/blurry), and bounding box, and (4) clear spatial relationships between prominent objects with certainty.',
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a structured visual scene parser. Be conservative: mark certainty as medium or low whenever objects are occluded, crowded, or text is blurry.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sceneSummary: { type: Type.STRING },
            objects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  count: { type: Type.INTEGER },
                  certainty: { type: Type.STRING },
                  bbox: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                },
                required: ['label', 'count', 'certainty'],
              },
            },
            visibleText: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  location: { type: Type.STRING },
                  legibility: { type: Type.STRING },
                  bbox: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                },
                required: ['text', 'location', 'legibility'],
              },
            },
            spatialRelations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING },
                  certainty: { type: Type.STRING },
                },
                required: ['description', 'certainty'],
              },
            },
          },
          required: ['sceneSummary', 'objects', 'visibleText', 'spatialRelations'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<AnalyzedSceneInventory>;
  return {
    sceneSummary: parsed.sceneSummary || 'Uploaded visual scene',
    objects: Array.isArray(parsed.objects) ? parsed.objects : [],
    visibleText: Array.isArray(parsed.visibleText) ? parsed.visibleText : [],
    spatialRelations: Array.isArray(parsed.spatialRelations) ? parsed.spatialRelations : [],
  };
}

export interface GeneratedCandidateQuestion {
  id: string;
  prompt: string;
  taskType:
    | 'Object identification'
    | 'Object counting'
    | 'Scene understanding'
    | 'Text recognition (OCR)'
    | 'Spatial reasoning';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  verificationMethod: 'exact' | 'normalized' | 'numerical' | 'human_review';
  candidateAnswer: string;
  supportingEvidence: string;
  answerabilityClarity: 'clear' | 'ambiguous';
  evidenceRegions: Array<{ x: number; y: number; width: number; height: number; label?: string }>;
}

/**
 * Stages 2 & 3: Generate balanced visual questions and establish candidate reference answers from scene inventory
 */
export async function generateQuestionsAndCandidates(
  imageBase64: string,
  mimeType: string,
  inventory: AnalyzedSceneInventory
): Promise<GeneratedCandidateQuestion[]> {
  const ai = getAiClient();

  const hasReadableText = inventory.visibleText.some((t) => t.legibility !== 'blurry');
  const prompt = [
    'Using this image and its extracted visual inventory, generate a balanced benchmark set of 4 to 5 objective visual questions.',
    'Cover these task types when reliably answerable from the image:',
    '- Object identification',
    '- Object counting',
    '- Scene understanding',
    hasReadableText
      ? '- Text recognition (OCR)'
      : '- Skip Text recognition (OCR) if no clear readable text exists in the image; include another reliable Object identification or Spatial reasoning question instead.',
    '- Spatial reasoning',
    'Rules:',
    '1. Avoid questions that cannot be reliably answered from the image.',
    '2. Keep candidateAnswer concise and unambiguous (e.g., an integer for counting, exact visible string for OCR, short noun phrase for identification/spatial).',
    '3. Provide supportingEvidence describing what in the image justifies candidateAnswer, and include evidenceBbox [ymin, xmin, ymax, xmax] (0-1000) when localized.',
    '4. Set answerabilityClarity to "ambiguous" if the count/text/object is partially occluded, subjective, or uncertain.',
    `Scene Inventory JSON: ${JSON.stringify(inventory)}`,
  ].join('\n');

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          { text: prompt },
        ],
      },
      config: {
        systemInstruction:
          'You create rigorous visual AI evaluation questions and concise candidate reference answers. Output strictly valid JSON.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              taskType: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              verificationMethod: { type: Type.STRING },
              candidateAnswer: { type: Type.STRING },
              supportingEvidence: { type: Type.STRING },
              answerabilityClarity: { type: Type.STRING },
              evidenceBbox: { type: Type.ARRAY, items: { type: Type.INTEGER } },
            },
            required: [
              'prompt',
              'taskType',
              'difficulty',
              'verificationMethod',
              'candidateAnswer',
              'supportingEvidence',
              'answerabilityClarity',
            ],
          },
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '[]').trim()) as Array<{
    prompt: string;
    taskType: string;
    difficulty: string;
    verificationMethod: string;
    candidateAnswer: string;
    supportingEvidence: string;
    answerabilityClarity: string;
    evidenceBbox?: number[];
  }>;

  const validTasks = new Set([
    'Object identification',
    'Object counting',
    'Scene understanding',
    'Text recognition (OCR)',
    'Spatial reasoning',
  ]);

  return (Array.isArray(raw) ? raw : []).slice(0, 5).map((item, idx) => {
    const taskType = validTasks.has(item.taskType)
      ? (item.taskType as GeneratedCandidateQuestion['taskType'])
      : 'Scene understanding';
    const difficulty =
      item.difficulty === 'Easy' || item.difficulty === 'Medium' || item.difficulty === 'Hard'
        ? item.difficulty
        : 'Medium';
    const verificationMethod =
      item.verificationMethod === 'exact' ||
      item.verificationMethod === 'normalized' ||
      item.verificationMethod === 'numerical' ||
      item.verificationMethod === 'human_review'
        ? item.verificationMethod
        : taskType === 'Object counting'
        ? 'numerical'
        : taskType === 'Text recognition (OCR)'
        ? 'exact'
        : 'normalized';

    const region = bboxToEvidenceRegion(item.evidenceBbox, taskType);
    return {
      id: `q-auto-${Date.now()}-${idx}`,
      prompt: item.prompt,
      taskType,
      difficulty,
      verificationMethod,
      candidateAnswer: (item.candidateAnswer || '').trim(),
      supportingEvidence: (item.supportingEvidence || '').trim(),
      answerabilityClarity: item.answerabilityClarity === 'ambiguous' ? 'ambiguous' : 'clear',
      evidenceRegions: region ? [region] : [],
    };
  });
}

export interface VerifiedQuestionResult {
  id: string;
  prompt: string;
  taskType: GeneratedCandidateQuestion['taskType'];
  difficulty: 'Easy' | 'Medium' | 'Hard';
  verificationMethod: 'exact' | 'normalized' | 'numerical' | 'human_review';
  groundTruth: string;
  groundTruthConfirmed: boolean;
  groundTruthSource: 'independently_verified' | 'ai_proposed';
  confidence: 'High' | 'Medium' | 'Low';
  supportingEvidence: string;
  verificationNote: string;
  blindVerifierAnswer: string;
  blindVerifierReasoning: string;
  flaggedForReview: boolean;
  evidenceRegions: Array<{ x: number; y: number; width: number; height: number; label?: string }>;
}

/**
 * Stage 4: Independent Verification Pipeline.
 * A separate model (gemini-3.1-flash-lite) answers every question BLIND (without seeing candidateAnswer).
 * Then programmatic cross-checking + certainty inspection adjudicate whether ground truth is
 * independently_verified or flagged_for_review (ai_proposed).
 */
export async function verifyAnswersIndependently(
  imageBase64: string,
  mimeType: string,
  inventory: AnalyzedSceneInventory,
  candidates: GeneratedCandidateQuestion[]
): Promise<VerifiedQuestionResult[]> {
  const ai = getAiClient();

  const verifiedList = await Promise.all(
    candidates.map(async (c): Promise<VerifiedQuestionResult> => {
      // Blind independent call using separate model family (gemini-3.1-flash-lite)
      let blindAnswer = '';
      let blindReasoning = '';
      let visualClarity: 'clear' | 'uncertain' | 'unreadable' = 'uncertain';

      try {
        const guidance =
          c.taskType === 'Object counting'
            ? 'Return only the integer count in "answer".'
            : c.taskType === 'Text recognition (OCR)'
            ? 'Transcribe the exact visible text in "answer".'
            : 'Provide a concise, factual answer in "answer".';

        const resp = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: {
              parts: [
                { inlineData: { mimeType, data: imageBase64 } },
                {
                  text: `Examine this image independently and answer: "${c.prompt}". ${guidance} Also evaluate visualClarity: "clear" if unambiguous, "uncertain" if occluded/ambiguous, or "unreadable" if text/target cannot be reliably read.`,
                },
              ],
            },
            config: {
              systemInstruction:
                'You are an independent visual verification model. Do not guess when an object, count, or text is unclear—mark visualClarity as uncertain or unreadable.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  answer: { type: Type.STRING },
                  reasoning: { type: Type.STRING },
                  visualClarity: { type: Type.STRING },
                },
                required: ['answer', 'reasoning', 'visualClarity'],
              },
            },
          })
        );

        const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
          answer?: string;
          reasoning?: string;
          visualClarity?: string;
        };
        blindAnswer = (parsed.answer || '').trim();
        blindReasoning = (parsed.reasoning || '').trim();
        if (
          parsed.visualClarity === 'clear' ||
          parsed.visualClarity === 'uncertain' ||
          parsed.visualClarity === 'unreadable'
        ) {
          visualClarity = parsed.visualClarity;
        }
      } catch (err: unknown) {
        blindAnswer = '';
        blindReasoning = err instanceof Error ? err.message : 'Blind verifier call failed.';
        visualClarity = 'uncertain';
      }

      // Check scene inventory uncertainty signals
      const hasLowCertaintyObject =
        c.taskType === 'Object counting' &&
        inventory.objects.some(
          (o) =>
            o.certainty === 'low' &&
            c.prompt.toLowerCase().includes(o.label.toLowerCase().split(' ')[0] || '')
        );
      const hasUnclearText =
        c.taskType === 'Text recognition (OCR)' &&
        inventory.visibleText.some(
          (t) =>
            t.legibility !== 'clear' &&
            normalizeForComparison(c.candidateAnswer).includes(normalizeForComparison(t.text))
        );

      // Deterministic consensus check between primary candidate and blind verifier
      const candNorm = normalizeForComparison(c.candidateAnswer);
      const blindNorm = normalizeForComparison(blindAnswer);

      let consensus = false;
      if (c.verificationMethod === 'numerical') {
        const n1 = extractNumeric(c.candidateAnswer);
        const n2 = extractNumeric(blindAnswer);
        consensus = n1 !== null && n2 !== null && n1 === n2;
      } else if (c.verificationMethod === 'exact') {
        consensus =
          c.candidateAnswer.trim() !== '' &&
          c.candidateAnswer.trim() === blindAnswer.trim();
      } else {
        consensus =
          candNorm !== '' &&
          (candNorm === blindNorm ||
            (candNorm.length > 3 && blindNorm.includes(candNorm)) ||
            (blindNorm.length > 3 && candNorm.includes(blindNorm)));
      }

      const isUncertain =
        c.answerabilityClarity === 'ambiguous' ||
        visualClarity !== 'clear' ||
        hasLowCertaintyObject ||
        hasUnclearText ||
        !blindAnswer;

      if (consensus && !isUncertain) {
        return {
          id: c.id,
          prompt: c.prompt,
          taskType: c.taskType,
          difficulty: c.difficulty,
          verificationMethod: c.verificationMethod,
          groundTruth: c.candidateAnswer,
          groundTruthConfirmed: true,
          groundTruthSource: 'independently_verified',
          confidence: 'High',
          supportingEvidence: c.supportingEvidence,
          verificationNote:
            'Independently verified: Primary scene analyzer and blind verifier (Gemini 3.1 Flash-Lite) reached exact consensus with clear visual evidence.',
          blindVerifierAnswer: blindAnswer,
          blindVerifierReasoning: blindReasoning,
          flaggedForReview: false,
          evidenceRegions: c.evidenceRegions,
        };
      }

      // Flag for human review whenever uncertain, unreadable, or verifier disagrees
      const reasonParts: string[] = [];
      if (!consensus) {
        reasonParts.push(
          `Candidate ("${c.candidateAnswer || 'empty'}") differed from independent blind verifier ("${blindAnswer || 'unavailable'}").`
        );
      }
      if (c.answerabilityClarity === 'ambiguous') {
        reasonParts.push('Primary scene analyzer marked target clarity as ambiguous.');
      }
      if (visualClarity !== 'clear') {
        reasonParts.push(`Independent verifier rated visual clarity as "${visualClarity}".`);
      }
      if (hasLowCertaintyObject) {
        reasonParts.push('Scene inventory flagged low counting certainty due to crowding or occlusion.');
      }
      if (hasUnclearText) {
        reasonParts.push('Visible text legibility was rated partial or blurry.');
      }

      return {
        id: c.id,
        prompt: c.prompt,
        taskType: c.taskType,
        difficulty: c.difficulty,
        verificationMethod: c.verificationMethod,
        groundTruth: c.candidateAnswer,
        groundTruthConfirmed: false,
        groundTruthSource: 'ai_proposed',
        confidence: consensus ? 'Medium' : 'Low',
        supportingEvidence: c.supportingEvidence,
        verificationNote:
          reasonParts.join(' ') || 'Flagged for human review before locking ground truth.',
        blindVerifierAnswer: blindAnswer,
        blindVerifierReasoning: blindReasoning,
        flaggedForReview: true,
        evidenceRegions: c.evidenceRegions,
      };
    })
  );

  return verifiedList;
}

export interface SuggestedQuestionItem {
  prompt: string;
  taskType: string;
  verificationMethod: 'exact' | 'normalized' | 'numerical' | 'human_review';
  draftHint: string;
}

export async function suggestQuestionsForImage(
  imageBase64: string,
  mimeType: string,
  categoryHint?: string
): Promise<SuggestedQuestionItem[]> {
  const ai = getAiClient();

  const promptText = [
    'Analyze this image and propose 3 clear, objective visual evaluation questions suitable for benchmarking AI vision models.',
    categoryHint ? `Context category: ${categoryHint}.` : '',
    'Cover diverse tasks when appropriate: Object counting, Object identification, Text recognition (OCR), Spatial reasoning, or Scene understanding.',
    'For each question, provide a short draftHint (a tentative visual observation that the human user MUST verify or edit before using as ground truth).',
    'Set verificationMethod to "numerical" for counts/numbers, "exact" for strict codes/OCR strings, "normalized" for short object names/labels, or "human_review" for descriptive scene understanding.',
  ]
    .filter(Boolean)
    .join(' ');

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          { text: promptText },
        ],
      },
      config: {
        systemInstruction:
          'You design precise visual benchmark questions with unambiguous wording. Always output valid JSON matching the schema.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              taskType: { type: Type.STRING },
              verificationMethod: { type: Type.STRING },
              draftHint: { type: Type.STRING },
            },
            required: ['prompt', 'taskType', 'verificationMethod', 'draftHint'],
          },
        },
      },
    })
  );

  const rawText = (response.text ?? '[]').trim();
  const parsed = JSON.parse(rawText) as SuggestedQuestionItem[];
  return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
}

export interface VisionEvaluationOutput {
  answer: string;
  reasoning: string;
  latencyMs: number;
  error?: string;
}

export async function runLiveGeminiVision(
  model: ServerVisionModel,
  imageBase64: string,
  mimeType: string,
  questionPrompt: string,
  taskType: string
): Promise<VisionEvaluationOutput> {
  const start = Date.now();
  if (!isGeminiConfigured()) {
    return {
      answer: '',
      reasoning: '',
      latencyMs: Date.now() - start,
      error:
        'GEMINI_API_KEY is not configured in the server environment. Check Settings > Secrets.',
    };
  }

  try {
    const ai = getAiClient();

    const taskGuidance =
      taskType === 'Object counting'
        ? 'If counting, return only the final integer or number in "answer" (e.g., "6").'
        : taskType === 'Text recognition (OCR)'
        ? 'If transcribing text, return the exact visible characters in "answer" without extra quotes.'
        : 'Keep "answer" concise, direct, and factual (1-8 words when possible).';

    const thinkingConfig =
      model.modelId === 'gemini-4-hydrogen' && model.thinkingLevel
        ? {
            thinkingLevel:
              model.thinkingLevel === 'HIGH' ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
          }
        : undefined;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: model.modelId,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: `Question (${taskType}): ${questionPrompt}\n${taskGuidance}`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are a vision system being benchmarked. Examine the image carefully and answer the question accurately. Provide a concise "answer" and a brief 1-sentence "reasoning" describing the visual evidence you observed.',
          ...(thinkingConfig ? { thinkingConfig } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Direct, concise final answer to the visual question.',
              },
              reasoning: {
                type: Type.STRING,
                description: 'Brief 1-sentence visual justification based on the image.',
              },
            },
            required: ['answer', 'reasoning'],
          },
        },
      })
    );

    const latencyMs = Date.now() - start;
    const rawText = (response.text ?? '').trim();

    try {
      const parsed = JSON.parse(rawText) as { answer?: string; reasoning?: string };
      return {
        answer: (parsed.answer ?? rawText).trim(),
        reasoning: (parsed.reasoning ?? '').trim(),
        latencyMs,
      };
    } catch {
      return {
        answer: rawText,
        reasoning: 'Returned unstructured text response.',
        latencyMs,
      };
    }
  } catch (err: unknown) {
    const latencyMs = Date.now() - start;
    const message = err instanceof Error ? err.message : String(err);
    return {
      answer: '',
      reasoning: '',
      latencyMs,
      error: formatGeminiError(message),
    };
  }
}

function formatGeminiError(message: string): string {
  if (message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return 'API permission denied (403). Verify GEMINI_API_KEY in Settings > Secrets.';
  }
  if (message.includes('API_KEY_INVALID') || message.includes('400')) {
    return 'Invalid request or API key (400). Check GEMINI_API_KEY in Settings > Secrets.';
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return 'Rate limit or quota reached (429). Retry shortly or check billing quota.';
  }
  if (message.includes('NOT_FOUND') || message.includes('404')) {
    return 'Model endpoint not found (404). Verify the selected model identifier.';
  }
  return message;
}

export function runDemoSimulation(
  model: ServerVisionModel,
  questionPrompt: string,
  taskType: string,
  referenceHint?: string
): VisionEvaluationOutput {
  const start = Date.now();
  const seedInput = `${model.id}:${questionPrompt}:${referenceHint ?? ''}`;
  let hash = 0;
  for (let i = 0; i < seedInput.length; i++) {
    hash = (hash * 31 + seedInput.charCodeAt(i)) >>> 0;
  }

  const baseTruth = (referenceHint ?? '').trim();
  const isCompact = model.id === 'demo-vision-compact';
  const accuracyThreshold = isCompact ? 55 : 82;
  const shouldBeAccurate = baseTruth.length > 0 && hash % 100 < accuracyThreshold;

  if (!baseTruth) {
    return {
      answer: isCompact ? 'Uncertain visual target' : 'Object detected in primary region',
      reasoning:
        '[Simulated Demo Output] No reference answer provided for deterministic simulation.',
      latencyMs: isCompact ? 185 : 340,
    };
  }

  if (shouldBeAccurate) {
    return {
      answer: baseTruth,
      reasoning: `[Simulated Demo Output] Identified "${baseTruth}" for ${taskType.toLowerCase()} prompt.`,
      latencyMs: (isCompact ? 160 : 320) + (hash % 90) + (Date.now() - start),
    };
  }

  let simulatedErrorAnswer = baseTruth;
  let reasoning = '[Simulated Demo Output] ';

  const numericVal = Number(baseTruth);
  if (taskType === 'Object counting' || (!Number.isNaN(numericVal) && baseTruth !== '')) {
    const delta = hash % 2 === 0 ? 1 : -1;
    const wrongNum = Math.max(0, (Number.isNaN(numericVal) ? 3 : numericVal) + delta);
    simulatedErrorAnswer = String(wrongNum);
    reasoning += `Simulated occlusion/double-count error resulting in ${wrongNum} instead of ${baseTruth}.`;
  } else if (taskType === 'Text recognition (OCR)') {
    simulatedErrorAnswer = baseTruth
      .replace(/0/g, 'O')
      .replace(/1/g, 'I')
      .replace(/5/g, 'S')
      .replace(/8/g, 'B');
    if (simulatedErrorAnswer === baseTruth) {
      simulatedErrorAnswer = baseTruth.slice(0, Math.max(1, baseTruth.length - 1)) + '?';
    }
    reasoning += `Simulated optical character confusion on dense label glyphs.`;
  } else if (taskType === 'Spatial reasoning') {
    const swapped = baseTruth
      .replace(/\bleft\b/gi, '__RIGHT__')
      .replace(/\bright\b/gi, 'left')
      .replace(/__RIGHT__/g, 'right')
      .replace(/\babove\b/gi, '__BELOW__')
      .replace(/\bbelow\b/gi, 'above')
      .replace(/__BELOW__/g, 'below');
    simulatedErrorAnswer = swapped !== baseTruth ? swapped : `Adjacent to ${baseTruth}`;
    reasoning += `Simulated spatial reference frame inversion.`;
  } else {
    simulatedErrorAnswer = isCompact
      ? `Similar category item (${baseTruth.split(' ')[0] ?? 'object'})`
      : `Partially matched: ${baseTruth.split(' ').slice(0, 2).join(' ')}`;
    reasoning += `Simulated coarse-grained classification drift.`;
  }

  return {
    answer: simulatedErrorAnswer,
    reasoning,
    latencyMs: (isCompact ? 190 : 370) + (hash % 120),
  };
}
