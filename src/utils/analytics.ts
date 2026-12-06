import type {
  DifficultyLevel,
  ErrorType,
  EvaluationSession,
  VisualTaskType,
} from '../types';

export interface ModelAggregateStat {
  modelId: string;
  modelName: string;
  provider: string;
  isDemo: boolean;
  total: number;
  correct: number;
  incorrect: number;
  needsReview: number;
  accuracyPct: number;
  avgLatencyMs: number;
}

export interface BreakdownStat {
  label: string;
  total: number;
  correct: number;
  accuracyPct: number;
}

export interface ErrorCountStat {
  errorType: ErrorType;
  count: number;
}

export interface SessionSummaryMetrics {
  totalQuestions: number;
  totalResponses: number;
  correctCount: number;
  incorrectCount: number;
  needsReviewCount: number;
  overallAccuracyPct: number;
  modelStats: ModelAggregateStat[];
  byTask: BreakdownStat[];
  byDifficulty: BreakdownStat[];
  errorCounts: ErrorCountStat[];
}

export function computeSessionMetrics(session: EvaluationSession): SessionSummaryMetrics {
  const modelMap = new Map<
    string,
    {
      modelId: string;
      modelName: string;
      provider: string;
      isDemo: boolean;
      total: number;
      correct: number;
      incorrect: number;
      needsReview: number;
      latencySum: number;
    }
  >();

  const taskMap = new Map<VisualTaskType, { total: number; correct: number }>();
  const diffMap = new Map<DifficultyLevel, { total: number; correct: number }>();
  const errMap = new Map<ErrorType, number>();

  let totalResponses = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let needsReviewCount = 0;

  for (const ev of session.evaluations) {
    const task = ev.question.taskType;
    const diff = ev.question.difficulty;

    for (const res of ev.results) {
      totalResponses++;
      if (res.status === 'correct') correctCount++;
      else if (res.status === 'incorrect') incorrectCount++;
      else needsReviewCount++;

      const m = modelMap.get(res.modelId) ?? {
        modelId: res.modelId,
        modelName: res.modelName,
        provider: res.provider,
        isDemo: res.isDemo,
        total: 0,
        correct: 0,
        incorrect: 0,
        needsReview: 0,
        latencySum: 0,
      };
      m.total++;
      if (res.status === 'correct') m.correct++;
      else if (res.status === 'incorrect') m.incorrect++;
      else m.needsReview++;
      m.latencySum += res.latencyMs;
      modelMap.set(res.modelId, m);

      const t = taskMap.get(task) ?? { total: 0, correct: 0 };
      t.total++;
      if (res.status === 'correct') t.correct++;
      taskMap.set(task, t);

      const d = diffMap.get(diff) ?? { total: 0, correct: 0 };
      d.total++;
      if (res.status === 'correct') d.correct++;
      diffMap.set(diff, d);

      if (res.errorType !== 'None') {
        errMap.set(res.errorType, (errMap.get(res.errorType) ?? 0) + 1);
      }
    }
  }

  const decidable = correctCount + incorrectCount;
  const overallAccuracyPct = decidable > 0 ? Math.round((correctCount / decidable) * 100) : 0;

  const modelStats: ModelAggregateStat[] = Array.from(modelMap.values()).map((m) => {
    const mDecidable = m.correct + m.incorrect;
    return {
      modelId: m.modelId,
      modelName: m.modelName,
      provider: m.provider,
      isDemo: m.isDemo,
      total: m.total,
      correct: m.correct,
      incorrect: m.incorrect,
      needsReview: m.needsReview,
      accuracyPct: mDecidable > 0 ? Math.round((m.correct / mDecidable) * 100) : 0,
      avgLatencyMs: m.total > 0 ? Math.round(m.latencySum / m.total) : 0,
    };
  });

  const byTask: BreakdownStat[] = Array.from(taskMap.entries()).map(([label, v]) => ({
    label,
    total: v.total,
    correct: v.correct,
    accuracyPct: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
  }));

  const byDifficulty: BreakdownStat[] = Array.from(diffMap.entries()).map(([label, v]) => ({
    label,
    total: v.total,
    correct: v.correct,
    accuracyPct: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
  }));

  const errorCounts: ErrorCountStat[] = Array.from(errMap.entries())
    .map(([errorType, count]) => ({ errorType, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalQuestions: session.evaluations.length,
    totalResponses,
    correctCount,
    incorrectCount,
    needsReviewCount,
    overallAccuracyPct,
    modelStats,
    byTask,
    byDifficulty,
    errorCounts,
  };
}

export function computeGlobalMetrics(sessions: EvaluationSession[]) {
  const realSessions = sessions.filter((s) => !s.isDemoSession);
  const targetSessions = realSessions.length > 0 ? realSessions : sessions;

  const uniqueModelIds = new Set<string>();
  let totalEvaluations = 0;
  let totalCorrect = 0;
  let totalDecidable = 0;

  const modelAgg = new Map<
    string,
    {
      modelId: string;
      modelName: string;
      provider: string;
      isDemo: boolean;
      correct: number;
      decidable: number;
      total: number;
      latencySum: number;
    }
  >();

  const taskAgg = new Map<VisualTaskType, { total: number; correct: number; decidable: number }>();

  sessions.forEach((s) => {
    totalEvaluations++;
    s.selectedModelIds.forEach((id) => uniqueModelIds.add(id));

    for (const ev of s.evaluations) {
      const task = ev.question.taskType;
      for (const res of ev.results) {
        const m = modelAgg.get(res.modelId) ?? {
          modelId: res.modelId,
          modelName: res.modelName,
          provider: res.provider,
          isDemo: res.isDemo,
          correct: 0,
          decidable: 0,
          total: 0,
          latencySum: 0,
        };
        m.total++;
        m.latencySum += res.latencyMs;
        if (res.status === 'correct') {
          m.correct++;
          m.decidable++;
        } else if (res.status === 'incorrect') {
          m.decidable++;
        }
        modelAgg.set(res.modelId, m);

        const t = taskAgg.get(task) ?? { total: 0, correct: 0, decidable: 0 };
        t.total++;
        if (res.status === 'correct') {
          t.correct++;
          t.decidable++;
        } else if (res.status === 'incorrect') {
          t.decidable++;
        }
        taskAgg.set(task, t);
      }
    }
  });

  targetSessions.forEach((s) => {
    const m = computeSessionMetrics(s);
    totalCorrect += m.correctCount;
    totalDecidable += m.correctCount + m.incorrectCount;
  });

  const modelPerformance: ModelAggregateStat[] = Array.from(modelAgg.values())
    .map((m) => ({
      modelId: m.modelId,
      modelName: m.modelName,
      provider: m.provider,
      isDemo: m.isDemo,
      total: m.total,
      correct: m.correct,
      incorrect: m.decidable - m.correct,
      needsReview: m.total - m.decidable,
      accuracyPct: m.decidable > 0 ? Math.round((m.correct / m.decidable) * 100) : 0,
      avgLatencyMs: m.total > 0 ? Math.round(m.latencySum / m.total) : 0,
    }))
    .sort((a, b) => b.accuracyPct - a.accuracyPct);

  const taskDifficultyList = Array.from(taskAgg.entries())
    .map(([label, v]) => ({
      label,
      total: v.total,
      correct: v.correct,
      accuracyPct: v.decidable > 0 ? Math.round((v.correct / v.decidable) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct); // Lowest accuracy first = most challenging

  const ALL_TASKS: VisualTaskType[] = [
    'Object counting',
    'Text recognition (OCR)',
    'Object identification',
    'Spatial reasoning',
    'Scene understanding',
  ];

  let totalTaskQuestions = 0;
  const questionCountByTask = new Map<VisualTaskType, number>();
  sessions.forEach((s) => {
    s.evaluations.forEach((ev) => {
      totalTaskQuestions++;
      questionCountByTask.set(
        ev.question.taskType,
        (questionCountByTask.get(ev.question.taskType) ?? 0) + 1
      );
    });
  });

  const taskDistribution = ALL_TASKS.map((task) => {
    const qCount = questionCountByTask.get(task) ?? 0;
    const agg = taskAgg.get(task);
    const accuracyPct =
      agg && agg.decidable > 0 ? Math.round((agg.correct / agg.decidable) * 100) : null;
    const sharePct =
      totalTaskQuestions > 0 ? Math.round((qCount / totalTaskQuestions) * 100) : 0;
    return {
      task,
      questionCount: qCount,
      sharePct,
      totalResponses: agg?.total ?? 0,
      correctResponses: agg?.correct ?? 0,
      accuracyPct,
    };
  });

  return {
    totalEvaluations,
    imagesTested: sessions.length,
    modelsEvaluated: uniqueModelIds.size,
    averageAccuracyPct: totalDecidable > 0 ? Math.round((totalCorrect / totalDecidable) * 100) : null,
    includesOnlyDemo: realSessions.length === 0 && sessions.length > 0,
    modelPerformance,
    challengingTasks: taskDifficultyList,
    taskDistribution,
    totalTaskQuestions,
  };
}
