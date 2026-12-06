import type {
  ErrorType,
  EvaluationOrigin,
  ModelQuestionResult,
  ModelRawResponse,
  TestQuestion,
  VerificationMethod,
  VerificationStatus,
} from '../types';

const NUMBER_WORDS: Record<string, string> = {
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
  thirteen: '13',
  fourteen: '14',
  fifteen: '15',
  sixteen: '16',
  seventeen: '17',
  eighteen: '18',
  nineteen: '19',
  twenty: '20',
};

export function normalizeText(input: string): string {
  const lowered = input
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9.%$+\-/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = lowered
    .split(' ')
    .filter((w) => w && !['a', 'an', 'the', 'is', 'are', 'there', 'it'].includes(w))
    .map((w) => NUMBER_WORDS[w] ?? w);

  return words.join(' ').trim();
}

export function extractNumber(input: string): number | null {
  const cleaned = normalizeText(input);
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function classifyError(
  question: TestQuestion,
  truth: string,
  answer: string,
  status: VerificationStatus
): { errorType: ErrorType; explanation: string } {
  if (status === 'correct') {
    return { errorType: 'None', explanation: 'Matches verified ground truth.' };
  }
  if (status === 'needs_review') {
    return {
      errorType: 'Ambiguous Format',
      explanation: `Model answered "${answer}", which partially aligns or uses phrasing that requires human verification against "${truth}".`,
    };
  }

  const task = question.taskType;
  if (task === 'Object counting') {
    const tNum = extractNumber(truth);
    const aNum = extractNumber(answer);
    if (tNum !== null && aNum !== null) {
      const diff = aNum - tNum;
      const sign = diff > 0 ? `+${diff}` : `${diff}`;
      return {
        errorType: 'Counting Error',
        explanation: `Model counted ${aNum} instead of verified ground truth ${tNum} (delta ${sign}).`,
      };
    }
    return {
      errorType: 'Counting Error',
      explanation: `Expected numeric count "${truth}", but model returned "${answer}".`,
    };
  }

  if (task === 'Text recognition (OCR)') {
    const dist = levenshtein(truth.trim(), answer.trim());
    return {
      errorType: 'OCR Mismatch',
      explanation: `Character mismatch (edit distance ${dist}): expected "${truth}", observed "${answer}".`,
    };
  }

  if (task === 'Spatial reasoning') {
    const spatialPairs = [
      ['left', 'right'],
      ['above', 'below'],
      ['top', 'bottom'],
      ['front', 'behind'],
      ['north', 'south'],
      ['east', 'west'],
    ];
    const tLow = truth.toLowerCase();
    const aLow = answer.toLowerCase();
    for (const [d1, d2] of spatialPairs) {
      if ((tLow.includes(d1) && aLow.includes(d2)) || (tLow.includes(d2) && aLow.includes(d1))) {
        return {
          errorType: 'Spatial Confusion',
          explanation: `Directional reversal detected (${d1}/${d2} swap): expected "${truth}", got "${answer}".`,
        };
      }
    }
    return {
      errorType: 'Spatial Confusion',
      explanation: `Spatial relationship mismatch: expected "${truth}", got "${answer}".`,
    };
  }

  const tNum = extractNumber(truth);
  const aNum = extractNumber(answer);
  if (tNum !== null && aNum !== null && tNum !== aNum) {
    return {
      errorType: 'Counting Error',
      explanation: `Numeric value mismatch: expected ${tNum}, got ${aNum}.`,
    };
  }

  if (answer.length > truth.length * 3 && !normalizeText(answer).includes(normalizeText(truth))) {
    return {
      errorType: 'Hallucination',
      explanation: `Model produced an unsupported or extraneous answer ("${answer}") inconsistent with "${truth}".`,
    };
  }

  return {
    errorType: 'Misclassification',
    explanation: `Semantic mismatch: expected "${truth}", model predicted "${answer}".`,
  };
}

export function verifyModelResponse(
  question: TestQuestion,
  raw: ModelRawResponse,
  defaultTolerance = 0
): ModelQuestionResult {
  const origin: EvaluationOrigin = raw.isDemo ? 'demo_result' : 'verified_ground_truth';

  if (raw.error) {
    return {
      modelId: raw.modelId,
      modelName: raw.modelName,
      provider: raw.provider,
      isDemo: raw.isDemo,
      rawAnswer: raw.answer || 'No response',
      reasoning: raw.reasoning,
      latencyMs: raw.latencyMs,
      status: 'incorrect',
      errorType: 'Model Error',
      mismatchExplanation: raw.error,
      verificationMethodUsed: question.verificationMethod,
      resultOrigin: origin,
      error: raw.error,
    };
  }

  const method: VerificationMethod = question.verificationMethod;
  const truth = question.groundTruth.trim();
  const answer = raw.answer.trim();
  const tolerance = question.numericTolerance ?? defaultTolerance;

  let status: VerificationStatus = 'incorrect';

  if (method === 'exact') {
    if (answer === truth) {
      status = 'correct';
    } else if (answer.toLowerCase() === truth.toLowerCase()) {
      status = 'needs_review';
    } else {
      status = 'incorrect';
    }
  } else if (method === 'numerical') {
    const tNum = extractNumber(truth);
    const aNum = extractNumber(answer);
    if (tNum !== null && aNum !== null) {
      status = Math.abs(tNum - aNum) <= tolerance ? 'correct' : 'incorrect';
    } else if (normalizeText(answer) === normalizeText(truth)) {
      status = 'correct';
    } else {
      status = 'needs_review';
    }
  } else if (method === 'normalized') {
    const normTruth = normalizeText(truth);
    const normAns = normalizeText(answer);
    if (normTruth === normAns) {
      status = 'correct';
    } else {
      const tTokens = new Set(normTruth.split(' ').filter(Boolean));
      const aTokens = new Set(normAns.split(' ').filter(Boolean));
      let intersection = 0;
      tTokens.forEach((tok) => {
        if (aTokens.has(tok)) intersection++;
      });
      const union = new Set([...tTokens, ...aTokens]).size || 1;
      const jaccard = intersection / union;
      const containsTruth = normTruth.length > 2 && normAns.includes(normTruth);
      const containsAns = normAns.length > 2 && normTruth.includes(normAns);
      if (jaccard >= 0.78 || (containsTruth && normAns.length <= normTruth.length * 1.8)) {
        status = 'needs_review';
      } else if (containsAns && jaccard >= 0.5) {
        status = 'needs_review';
      } else {
        status = 'incorrect';
      }
    }
  } else {
    // human_review
    const normTruth = normalizeText(truth);
    const normAns = normalizeText(answer);
    if (normTruth === normAns) {
      status = 'correct';
    } else {
      status = 'needs_review';
    }
  }

  const { errorType, explanation } = classifyError(question, truth, answer, status);

  return {
    modelId: raw.modelId,
    modelName: raw.modelName,
    provider: raw.provider,
    isDemo: raw.isDemo,
    rawAnswer: answer,
    reasoning: raw.reasoning,
    latencyMs: raw.latencyMs,
    status,
    errorType,
    mismatchExplanation: explanation,
    verificationMethodUsed: method,
    resultOrigin: origin,
  };
}
