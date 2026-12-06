import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  findModelById,
  getPublicModelList,
  isGeminiConfigured,
} from './server/models.ts';
import {
  analyzeUploadedImage,
  generateQuestionsAndCandidates,
  runDemoSimulation,
  runLiveGeminiVision,
  suggestQuestionsForImage,
  verifyAnswersIndependently,
  type AnalyzedSceneInventory,
  type GeneratedCandidateQuestion,
} from './server/geminiService.ts';
import {
  clearAllSessions,
  deleteSessionById,
  readSessions,
  upsertSession,
  type StoredSessionRecord,
} from './server/storage.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function extractBase64Payload(dataUrlOrBase64: string, fallbackMime?: string): {
  base64: string;
  mimeType: string;
} {
  const dataUrlMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrlOrBase64);
  if (dataUrlMatch) {
    const mime =
      dataUrlMatch[1].toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : dataUrlMatch[1].toLowerCase();
    return {
      mimeType: mime,
      base64: dataUrlMatch[2],
    };
  }
  const normalizedFallback =
    fallbackMime && fallbackMime.toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : (fallbackMime || 'image/png').toLowerCase();
  return {
    mimeType: normalizedFallback,
    base64: dataUrlOrBase64,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: isGeminiConfigured(),
      storageMode: 'persistent-server-json',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/models', (_req, res) => {
    res.json({
      geminiConfigured: isGeminiConfigured(),
      models: getPublicModelList(),
    });
  });

  // Pipeline Stage 1: Analyze image into structured scene inventory
  app.post('/api/pipeline/analyze', async (req, res) => {
    try {
      const { imageDataUrl, mimeType } = req.body as {
        imageDataUrl?: string;
        mimeType?: string;
      };
      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Image payload is required.' });
        return;
      }
      const extracted = extractBase64Payload(imageDataUrl, mimeType);
      if (!ALLOWED_MIME_TYPES.has(extracted.mimeType)) {
        res.status(400).json({
          error: 'Unsupported image format. Please use JPG, JPEG, PNG, or WEBP.',
        });
        return;
      }

      const inventory = await analyzeUploadedImage(extracted.base64, extracted.mimeType);
      res.json({ inventory });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Image analysis stage failed.';
      res.status(500).json({ error: message });
    }
  });

  // Pipeline Stages 2 & 3: Generate balanced questions & candidate reference answers
  app.post('/api/pipeline/generate-questions', async (req, res) => {
    try {
      const { imageDataUrl, mimeType, inventory } = req.body as {
        imageDataUrl?: string;
        mimeType?: string;
        inventory?: AnalyzedSceneInventory;
      };
      if (!imageDataUrl || typeof imageDataUrl !== 'string' || !inventory) {
        res.status(400).json({ error: 'Image payload and scene inventory are required.' });
        return;
      }
      const extracted = extractBase64Payload(imageDataUrl, mimeType);
      if (!ALLOWED_MIME_TYPES.has(extracted.mimeType)) {
        res.status(400).json({ error: 'Unsupported image format.' });
        return;
      }

      const candidates = await generateQuestionsAndCandidates(
        extracted.base64,
        extracted.mimeType,
        inventory
      );
      res.json({ candidates });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Question generation stage failed.';
      res.status(500).json({ error: message });
    }
  });

  // Pipeline Stage 4: Independent blind verification of candidate reference answers
  app.post('/api/pipeline/verify-answers', async (req, res) => {
    try {
      const { imageDataUrl, mimeType, inventory, candidates } = req.body as {
        imageDataUrl?: string;
        mimeType?: string;
        inventory?: AnalyzedSceneInventory;
        candidates?: GeneratedCandidateQuestion[];
      };
      if (
        !imageDataUrl ||
        typeof imageDataUrl !== 'string' ||
        !inventory ||
        !Array.isArray(candidates)
      ) {
        res
          .status(400)
          .json({ error: 'Image payload, inventory, and candidate questions are required.' });
        return;
      }
      const extracted = extractBase64Payload(imageDataUrl, mimeType);
      if (!ALLOWED_MIME_TYPES.has(extracted.mimeType)) {
        res.status(400).json({ error: 'Unsupported image format.' });
        return;
      }

      const verifiedQuestions = await verifyAnswersIndependently(
        extracted.base64,
        extracted.mimeType,
        inventory,
        candidates
      );
      res.json({ verifiedQuestions });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Verification stage failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/questions/suggest', async (req, res) => {
    try {
      const { imageDataUrl, mimeType, categoryHint } = req.body as {
        imageDataUrl?: string;
        mimeType?: string;
        categoryHint?: string;
      };

      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Image payload is required.' });
        return;
      }

      const extracted = extractBase64Payload(imageDataUrl, mimeType);
      if (!ALLOWED_MIME_TYPES.has(extracted.mimeType)) {
        res.status(400).json({
          error: 'Unsupported image format. Please use JPG, JPEG, PNG, or WEBP.',
        });
        return;
      }

      const suggestions = await suggestQuestionsForImage(
        extracted.base64,
        extracted.mimeType,
        typeof categoryHint === 'string' ? categoryHint : undefined
      );

      res.json({ suggestions });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to suggest questions.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/evaluate', async (req, res) => {
    try {
      const { imageDataUrl, mimeType, questions, modelIds } = req.body as {
        imageDataUrl?: string;
        mimeType?: string;
        questions?: Array<{
          id: string;
          prompt: string;
          taskType: string;
          referenceHintForDemoOnly?: string;
        }>;
        modelIds?: string[];
      };

      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Image payload is required.' });
        return;
      }
      if (!Array.isArray(questions) || questions.length === 0) {
        res.status(400).json({ error: 'At least one visual question is required.' });
        return;
      }
      if (!Array.isArray(modelIds) || modelIds.length === 0) {
        res.status(400).json({ error: 'Select at least one vision model to evaluate.' });
        return;
      }

      const extracted = extractBase64Payload(imageDataUrl, mimeType);
      if (!ALLOWED_MIME_TYPES.has(extracted.mimeType)) {
        res.status(400).json({
          error: 'Unsupported image format. Please use JPG, JPEG, PNG, or WEBP.',
        });
        return;
      }

      const selectedModels = modelIds
        .map((id) => findModelById(id))
        .filter((m): m is NonNullable<typeof m> => Boolean(m));

      if (selectedModels.length === 0) {
        res.status(400).json({ error: 'No valid models found in selection.' });
        return;
      }

      const questionOutputs = await Promise.all(
        questions.map(async (q) => {
          const modelResponses = await Promise.all(
            selectedModels.map(async (model) => {
              if (model.isDemo) {
                const sim = runDemoSimulation(
                  model,
                  q.prompt,
                  q.taskType,
                  q.referenceHintForDemoOnly
                );
                return {
                  modelId: model.id,
                  modelName: model.name,
                  provider: model.provider,
                  isDemo: true,
                  answer: sim.answer,
                  reasoning: sim.reasoning,
                  latencyMs: sim.latencyMs,
                  error: sim.error,
                };
              }

              const live = await runLiveGeminiVision(
                model,
                extracted.base64,
                extracted.mimeType,
                q.prompt,
                q.taskType
              );
              return {
                modelId: model.id,
                modelName: model.name,
                provider: model.provider,
                isDemo: false,
                answer: live.answer,
                reasoning: live.reasoning,
                latencyMs: live.latencyMs,
                error: live.error,
              };
            })
          );

          return {
            questionId: q.id,
            responses: modelResponses,
          };
        })
      );

      res.json({ results: questionOutputs });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Evaluation execution failed.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/sessions', (_req, res) => {
    const sessions = readSessions();
    res.json({ sessions, storageMode: 'persistent-server-json' });
  });

  app.post('/api/sessions', (req, res) => {
    try {
      const session = req.body as StoredSessionRecord;
      if (!session || typeof session.id !== 'string' || !session.id.trim()) {
        res.status(400).json({ error: 'Valid session object with id is required.' });
        return;
      }
      const sessions = upsertSession(session);
      res.json({ ok: true, count: sessions.length, session });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save session.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/sessions/:id', (req, res) => {
    const { id } = req.params;
    const sessions = deleteSessionById(id);
    res.json({ ok: true, count: sessions.length });
  });

  app.delete('/api/sessions', (_req, res) => {
    clearAllSessions();
    res.json({ ok: true, count: 0 });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Visual Task Factory server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
