import type { EvaluationSession } from '../types';

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ');
  if (normalized.includes(',') || normalized.includes('"')) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function downloadSessionCsv(session: EvaluationSession): void {
  const headers = [
    'Session ID',
    'Session Title',
    'Created At',
    'Source Type',
    'Category',
    'Is Demo Session',
    'Question ID',
    'Task Type',
    'Difficulty',
    'Question Prompt',
    'Ground Truth',
    'Ground Truth Source',
    'Ground Truth Confidence',
    'Supporting Evidence',
    'Model Name',
    'Provider',
    'Model Answer',
    'Verification Status',
    'Result Origin',
    'Error Type',
    'Mismatch Explanation',
    'Latency (ms)',
  ];

  const rows: string[][] = [headers];

  for (const ev of session.evaluations) {
    for (const res of ev.results) {
      rows.push([
        session.id,
        session.title,
        session.createdAt,
        session.sourceType,
        session.category,
        session.isDemoSession ? 'Demo' : 'Live',
        ev.question.id,
        ev.question.taskType,
        ev.question.difficulty,
        ev.question.prompt,
        ev.question.groundTruth,
        ev.question.groundTruthSource,
        ev.question.confidence || 'Standard',
        ev.question.supportingEvidence || '',
        res.modelName,
        res.provider,
        res.rawAnswer,
        res.status,
        res.resultOrigin,
        res.errorType,
        res.mismatchExplanation,
        String(res.latencyMs),
      ]);
    }
  }

  const csvContent = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = session.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  link.download = `visual-task-factory-${slug || session.id}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
