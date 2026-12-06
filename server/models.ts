export interface ServerVisionModel {
  id: string;
  name: string;
  provider: string;
  modelId: string;
  thinkingLevel?: 'LOW' | 'HIGH';
  description: string;
  isDemo: boolean;
}

export const REGISTERED_MODELS: ServerVisionModel[] = [
  {
    id: 'gemini-4-hydrogen-high',
    name: 'Gemini 4 Hydrogen (Reasoning)',
    provider: 'Google Gemini',
    modelId: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
    description: 'High-depth multimodal reasoning for complex counting, spatial logic, and OCR.',
    isDemo: false,
  },
  {
    id: 'gemini-4-hydrogen-low',
    name: 'Gemini 4 Hydrogen (Fast)',
    provider: 'Google Gemini',
    modelId: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    description: 'Low-latency multimodal vision configuration optimized for throughput.',
    isDemo: false,
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash-Lite',
    provider: 'Google Gemini',
    modelId: 'gemini-3.1-flash-lite',
    description: 'Compact, lightweight vision model for straightforward recognition and OCR.',
    isDemo: false,
  },
  {
    id: 'demo-vision-alpha',
    name: 'Demo Vision Alpha (Simulated)',
    provider: 'Demo Simulator',
    modelId: 'demo-alpha',
    description: 'Simulated reference responses for offline walkthroughs. Always labeled Demo Result.',
    isDemo: true,
  },
  {
    id: 'demo-vision-compact',
    name: 'Demo Vision Compact (Simulated)',
    provider: 'Demo Simulator',
    modelId: 'demo-compact',
    description: 'Simulated compact model exhibiting typical counting/OCR error modes. Always labeled Demo Result.',
    isDemo: true,
  },
];

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

export function getPublicModelList() {
  const geminiReady = isGeminiConfigured();
  return REGISTERED_MODELS.map((m) => ({
    ...m,
    available: m.isDemo ? true : geminiReady,
    unavailableReason: m.isDemo
      ? undefined
      : geminiReady
      ? undefined
      : 'GEMINI_API_KEY is not configured in the server environment.',
  }));
}

export function findModelById(id: string): ServerVisionModel | undefined {
  return REGISTERED_MODELS.find((m) => m.id === id);
}
