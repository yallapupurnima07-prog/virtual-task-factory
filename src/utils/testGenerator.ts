import type {
  DifficultyLevel,
  EvidenceRegion,
  ImageCategory,
  TestQuestion,
  VisualTaskType,
} from '../types';

export interface GeneratedTestBundle {
  title: string;
  category: ImageCategory;
  primaryTask: VisualTaskType;
  difficulty: DifficultyLevel;
  imageDataUrl: string;
  imageMimeType: string;
  questions: TestQuestion[];
  sceneSummary: string;
}

class SeededRng {
  private state: number;
  constructor(seed: number) {
    this.state = seed % 2147483647;
    if (this.state <= 0) this.state += 2147483646;
  }
  next(): number {
    this.state = (this.state * 16807) % 2147483647;
    return (this.state - 1) / 2147483646;
  }
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}

const W = 960;
const H = 640;

function toRegion(x: number, y: number, width: number, height: number, label?: string): EvidenceRegion {
  return {
    x: Math.round((x / W) * 1000),
    y: Math.round((y / H) * 1000),
    width: Math.round((width / W) * 1000),
    height: Math.round((height / H) * 1000),
    label,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildSupermarketScene(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  difficulty: DifficultyLevel,
  primaryTask: VisualTaskType
): { questions: TestQuestion[]; summary: string } {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f1f5f9');
  bg.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Header aisle sign
  const aisleNum = rng.int(2, 14);
  const aisleCode = `AISLE ${aisleNum}B`;
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, 320, 24, 320, 56, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(aisleCode, W / 2, 60);

  const shelfCount = difficulty === 'Easy' ? 1 : difficulty === 'Medium' ? 2 : 3;
  const shelfYs =
    shelfCount === 1 ? [360] : shelfCount === 2 ? [240, 440] : [185, 345, 505];

  const catalog = [
    { name: 'Orange Juice', short: 'JUICE', color: '#ea580c', accent: '#fed7aa' },
    { name: 'Olive Oil', short: 'OIL', color: '#15803d', accent: '#bbf7d0' },
    { name: 'Blueberry Cereal', short: 'CEREAL', color: '#1d4ed8', accent: '#bfdbfe' },
    { name: 'Tomato Soup', short: 'SOUP', color: '#dc2626', accent: '#fecaca' },
  ];

  interface PlacedProduct {
    name: string;
    short: string;
    price: string;
    shelfIdx: number;
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const placed: PlacedProduct[] = [];
  const itemsPerShelf = difficulty === 'Easy' ? 4 : difficulty === 'Medium' ? 5 : 6;

  shelfYs.forEach((sy, sIdx) => {
    // Shelf backing & plank
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(70, sy - 110, 820, 110);
    ctx.fillStyle = '#334155';
    ctx.fillRect(60, sy, 840, 18);

    const slotW = 780 / itemsPerShelf;
    for (let i = 0; i < itemsPerShelf; i++) {
      if (difficulty === 'Hard' && rng.next() < 0.15 && i > 0) continue; // occasional gap
      const prod = rng.pick(catalog);
      const pw = difficulty === 'Hard' ? 68 : 86;
      const ph = difficulty === 'Hard' ? 84 : 96;
      const px = 95 + i * slotW + (slotW - pw) / 2;
      const py = sy - ph;
      const priceVal = `$${rng.int(2, 9)}.${rng.pick(['49', '79', '95', '99'])}`;

      // Shadow
      ctx.fillStyle = 'rgba(15,23,42,0.14)';
      ctx.fillRect(px + 6, py + 6, pw, ph);

      // Box
      ctx.fillStyle = prod.color;
      drawRoundedRect(ctx, px, py, pw, ph, 6);
      ctx.fill();

      // Label band
      ctx.fillStyle = prod.accent;
      ctx.fillRect(px + 6, py + 18, pw - 12, 34);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(prod.short, px + pw / 2, py + 39);

      // Price tag on shelf lip
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(px + pw / 2 - 26, sy + 2, 52, 14);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText(priceVal, px + pw / 2, sy + 13);

      placed.push({
        name: prod.name,
        short: prod.short,
        price: priceVal,
        shelfIdx: sIdx,
        x: px,
        y: py,
        w: pw,
        h: ph,
      });
    }
  });

  // Pick target product for counting
  const targetProd = rng.pick(catalog);
  const matching = placed.filter((p) => p.name === targetProd.name);
  const countTarget = matching.length;
  const featured = placed[Math.floor(placed.length / 2)] ?? placed[0];

  const questions: TestQuestion[] = [
    {
      id: `q-${Date.now()}-1`,
      prompt: `How many ${targetProd.name} (${targetProd.short}) packages are visible on the shelves?`,
      groundTruth: String(countTarget),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object counting',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: matching.map((m) => toRegion(m.x, m.y, m.w, m.h, m.short)),
    },
    {
      id: `q-${Date.now()}-2`,
      prompt: 'What is the exact aisle code printed on the dark overhead sign?',
      groundTruth: aisleCode,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Text recognition (OCR)',
      difficulty,
      verificationMethod: 'exact',
      evidenceRegions: [toRegion(320, 24, 320, 56, aisleCode)],
    },
    {
      id: `q-${Date.now()}-3`,
      prompt: `What price is listed on the yellow shelf tag directly beneath the center ${featured.name} (${featured.short})?`,
      groundTruth: featured.price,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: primaryTask === 'Spatial reasoning' ? 'Spatial reasoning' : 'Object identification',
      difficulty,
      verificationMethod: 'normalized',
      evidenceRegions: [toRegion(featured.x, featured.y, featured.w, featured.h + 20, featured.price)],
    },
  ];

  // Prioritize primaryTask first
  questions.sort((a, b) => (a.taskType === primaryTask ? -1 : b.taskType === primaryTask ? 1 : 0));

  return {
    questions,
    summary: `Retail shelf scene (${aisleCode}) with ${placed.length} labeled items across ${shelfCount} shelf tier(s).`,
  };
}

function buildAgricultureScene(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  difficulty: DifficultyLevel,
  primaryTask: VisualTaskType
): { questions: TestQuestion[]; summary: string } {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#dbeafe');
  sky.addColorStop(0.45, '#eff6ff');
  sky.addColorStop(0.451, '#dcfce7');
  sky.addColorStop(1, '#bbf7d0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Plot board sign
  const lotCode = `PLOT-${rng.pick(['N4', 'E7', 'S2', 'W9'])}-${rng.int(12, 88)}`;
  ctx.fillStyle = '#14532d';
  drawRoundedRect(ctx, 48, 36, 240, 68, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(lotCode, 72, 78);

  // Orchard tree canopies / crates
  const crateCount = difficulty === 'Easy' ? 4 : difficulty === 'Medium' ? 6 : 8;
  interface FruitItem {
    ripe: boolean;
    x: number;
    y: number;
    r: number;
  }
  const fruits: FruitItem[] = [];

  // Draw 2 trees
  const treeCenters = [
    { cx: 340, cy: 230 },
    { cx: 680, cy: 230 },
  ];
  treeCenters.forEach(({ cx, cy }) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - 22, cy + 40, 44, 150);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(cx - 45, cy - 20, 80, 0, Math.PI * 2);
    ctx.arc(cx + 50, cy - 10, 82, 0, Math.PI * 2);
    ctx.fill();
  });

  const totalFruits = difficulty === 'Easy' ? 6 : difficulty === 'Medium' ? 10 : 14;
  for (let i = 0; i < totalFruits; i++) {
    const tree = treeCenters[i % 2];
    const angle = rng.next() * Math.PI * 2;
    const dist = 25 + rng.next() * 75;
    const fx = tree.cx + Math.cos(angle) * dist;
    const fy = tree.cy + Math.sin(angle) * dist * 0.75;
    const ripe = rng.next() > 0.38;
    const r = difficulty === 'Hard' ? 12 : 16;

    ctx.fillStyle = ripe ? '#dc2626' : '#84cc16';
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    fruits.push({ ripe, x: fx, y: fy, r });
  }

  // Crates at bottom
  const crateStartX = 110;
  const crateSpacing = 740 / crateCount;
  for (let c = 0; c < crateCount; c++) {
    const x = crateStartX + c * crateSpacing;
    const y = 470;
    ctx.fillStyle = '#b45309';
    drawRoundedRect(ctx, x, y, 74, 58, 4);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, 74, 58);
  }

  const ripeFruits = fruits.filter((f) => f.ripe);
  const unripeFruits = fruits.filter((f) => !f.ripe);
  const leftTreeCount = fruits.filter((f) => f.x < 500).length;
  const rightTreeCount = fruits.length - leftTreeCount;
  const denserSide = leftTreeCount >= rightTreeCount ? 'left' : 'right';

  const questions: TestQuestion[] = [
    {
      id: `q-${Date.now()}-1`,
      prompt: 'How many ripe red apples are visible across both orchard trees?',
      groundTruth: String(ripeFruits.length),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object counting',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: ripeFruits.map((f) =>
        toRegion(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2, 'Ripe Apple')
      ),
    },
    {
      id: `q-${Date.now()}-2`,
      prompt: 'What exact plot identifier code is printed on the dark green field sign?',
      groundTruth: lotCode,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Text recognition (OCR)',
      difficulty,
      verificationMethod: 'exact',
      evidenceRegions: [toRegion(48, 36, 240, 68, lotCode)],
    },
    {
      id: `q-${Date.now()}-3`,
      prompt: 'How many wooden harvest crates are lined up along the ground?',
      groundTruth: String(crateCount),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: primaryTask === 'Spatial reasoning' ? 'Spatial reasoning' : 'Scene understanding',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: [toRegion(100, 465, 760, 70, `${crateCount} crates`)],
    },
  ];

  if (primaryTask === 'Spatial reasoning') {
    questions[2] = {
      id: `q-${Date.now()}-3`,
      prompt:
        leftTreeCount === rightTreeCount
          ? 'Are the wooden crates positioned above or below the tree canopies?'
          : 'Which tree (left or right) holds more total apples?',
      groundTruth: leftTreeCount === rightTreeCount ? 'below' : denserSide,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Spatial reasoning',
      difficulty,
      verificationMethod: 'normalized',
      evidenceRegions: [
        toRegion(
          denserSide === 'left' ? 200 : 540,
          90,
          280,
          280,
          `${denserSide} tree (${Math.max(leftTreeCount, rightTreeCount)})`
        ),
      ],
    };
  } else if (primaryTask === 'Object identification') {
    questions.unshift({
      id: `q-${Date.now()}-0`,
      prompt: 'How many unripe green apples are visible on the trees?',
      groundTruth: String(unripeFruits.length),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object identification',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: unripeFruits.map((f) =>
        toRegion(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2, 'Unripe')
      ),
    });
  }

  questions.sort((a, b) => (a.taskType === primaryTask ? -1 : b.taskType === primaryTask ? 1 : 0));

  return {
    questions: questions.slice(0, 3),
    summary: `Orchard scene (${lotCode}) with ${ripeFruits.length} ripe and ${unripeFruits.length} unripe apples plus ${crateCount} harvest crates.`,
  };
}

function buildTrafficScene(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  difficulty: DifficultyLevel,
  primaryTask: VisualTaskType
): { questions: TestQuestion[]; summary: string } {
  // Sky & road
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, W, 250);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 250, W, 390);

  // Lane dividers
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.moveTo(0, 445);
  ctx.lineTo(W, 445);
  ctx.stroke();
  ctx.setLineDash([]);

  // Highway / speed sign
  const speedLimit = rng.pick(['35', '45', '55', '65']);
  const routeCode = `RT-${rng.int(10, 99)}`;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 84, 52, 130, 148, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPEED LIMIT', 149, 86);
  ctx.font = 'bold 48px "JetBrains Mono", monospace';
  ctx.fillText(speedLimit, 149, 145);
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText(routeCode, 149, 182);

  // Traffic signal
  const activeLight = rng.pick(['Red', 'Amber', 'Green']);
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, 780, 46, 70, 168, 12);
  ctx.fill();
  const lights = [
    { name: 'Red', y: 82, active: '#ef4444', dim: '#450a0a' },
    { name: 'Amber', y: 130, active: '#f59e0b', dim: '#451a03' },
    { name: 'Green', y: 178, active: '#22c55e', dim: '#052e16' },
  ];
  lights.forEach((l) => {
    ctx.fillStyle = l.name === activeLight ? l.active : l.dim;
    ctx.beginPath();
    ctx.arc(815, l.y, 18, 0, Math.PI * 2);
    ctx.fill();
  });

  // Vehicles
  const vehicleCount = difficulty === 'Easy' ? 3 : difficulty === 'Medium' ? 5 : 7;
  const palette = [
    { label: 'red car', color: '#dc2626' },
    { label: 'blue car', color: '#2563eb' },
    { label: 'white van', color: '#f8fafc' },
    { label: 'yellow taxi', color: '#eab308' },
  ];

  interface Vehicle {
    label: string;
    lane: 'top' | 'bottom';
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const vehicles: Vehicle[] = [];
  const laneSlot = 820 / Math.ceil(vehicleCount / 2);

  for (let i = 0; i < vehicleCount; i++) {
    const lane: 'top' | 'bottom' = i % 2 === 0 ? 'top' : 'bottom';
    const colIdx = Math.floor(i / 2);
    const vType = rng.pick(palette);
    const vw = vType.label.includes('van') ? 128 : 108;
    const vh = 54;
    const vx = 70 + colIdx * laneSlot + (lane === 'bottom' ? 35 : 0);
    const vy = lane === 'top' ? 320 : 505;

    ctx.fillStyle = vType.color;
    drawRoundedRect(ctx, vx, vy, vw, vh, 10);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(vx + 18, vy + 10, vw - 36, 20); // windshield
    ctx.beginPath();
    ctx.arc(vx + 24, vy + vh, 12, 0, Math.PI * 2);
    ctx.arc(vx + vw - 24, vy + vh, 12, 0, Math.PI * 2);
    ctx.fill();

    vehicles.push({ label: vType.label, lane, x: vx, y: vy, w: vw, h: vh });
  }

  const questions: TestQuestion[] = [
    {
      id: `q-${Date.now()}-1`,
      prompt: 'How many total vehicles are present on the roadway?',
      groundTruth: String(vehicles.length),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object counting',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: vehicles.map((v) => toRegion(v.x, v.y, v.w, v.h, v.label)),
    },
    {
      id: `q-${Date.now()}-2`,
      prompt: 'What is the posted speed limit number on the white regulatory sign?',
      groundTruth: speedLimit,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Text recognition (OCR)',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: [toRegion(84, 52, 130, 148, `Speed ${speedLimit}`)],
    },
    {
      id: `q-${Date.now()}-3`,
      prompt: 'Which color light is currently illuminated on the traffic signal?',
      groundTruth: activeLight,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: primaryTask === 'Spatial reasoning' ? 'Spatial reasoning' : 'Scene understanding',
      difficulty,
      verificationMethod: 'normalized',
      evidenceRegions: [toRegion(780, 46, 70, 168, `${activeLight} signal`)],
    },
  ];

  if (primaryTask === 'Spatial reasoning') {
    const topCount = vehicles.filter((v) => v.lane === 'top').length;
    questions[2] = {
      id: `q-${Date.now()}-3`,
      prompt: 'How many vehicles are traveling in the upper lane (above the yellow dashed divider)?',
      groundTruth: String(topCount),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Spatial reasoning',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: vehicles
        .filter((v) => v.lane === 'top')
        .map((v) => toRegion(v.x, v.y, v.w, v.h, 'Upper lane')),
    };
  }

  questions.sort((a, b) => (a.taskType === primaryTask ? -1 : b.taskType === primaryTask ? 1 : 0));

  return {
    questions,
    summary: `Roadway intersection (${routeCode}, speed limit ${speedLimit}) with ${vehicles.length} vehicles and ${activeLight} traffic light.`,
  };
}

function buildIndustrialScene(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  difficulty: DifficultyLevel,
  primaryTask: VisualTaskType
): { questions: TestQuestion[]; summary: string } {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);

  // Panel backing
  ctx.fillStyle = '#334155';
  drawRoundedRect(ctx, 44, 40, W - 88, H - 80, 12);
  ctx.fill();

  const bayCode = `BAY-${rng.pick(['A', 'B', 'C'])}0${rng.int(1, 9)}`;
  const safetyCode = `${rng.pick(['480V', '240V', '600V'])}`;

  // Safety sign
  ctx.fillStyle = '#facc15';
  drawRoundedRect(ctx, 76, 68, 220, 82, 6);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAUTION HIGH VOLTAGE', 186, 98);
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(safetyCode, 186, 134);

  // Bay ID sign
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, 684, 68, 200, 82, 6);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(bayCode, 784, 118);

  // Gauges
  const gaugeCount = difficulty === 'Easy' ? 2 : difficulty === 'Medium' ? 3 : 4;
  const gaugeValues: number[] = [];
  const gaugeRegions: EvidenceRegion[] = [];
  const gaugeSpan = 740 / gaugeCount;

  for (let i = 0; i < gaugeCount; i++) {
    const cx = 110 + i * gaugeSpan + gaugeSpan / 2;
    const cy = 285;
    const psi = rng.int(20, 95);
    gaugeValues.push(psi);

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = psi > 75 ? '#dc2626' : '#0f172a';
    ctx.stroke();

    // Needle
    const angle = -Math.PI + (psi / 100) * Math.PI;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * 44, cy + Math.sin(angle) * 44);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${psi} PSI`, cx, cy + 38);

    gaugeRegions.push(toRegion(cx - 65, cy - 65, 130, 130, `${psi} PSI`));
  }

  // Pallets on warehouse floor
  const palletCount = difficulty === 'Easy' ? 3 : difficulty === 'Medium' ? 5 : 7;
  const palletRegions: EvidenceRegion[] = [];
  const pSpan = 780 / palletCount;
  for (let p = 0; p < palletCount; p++) {
    const px = 90 + p * pSpan;
    const py = 460;
    ctx.fillStyle = '#d97706';
    drawRoundedRect(ctx, px, py, 76, 86, 4);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(px, py + 74, 76, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText(`P-${p + 1}`, px + 38, py + 44);
    palletRegions.push(toRegion(px, py, 76, 86, `Pallet P-${p + 1}`));
  }

  const maxPsi = Math.max(...gaugeValues);

  const questions: TestQuestion[] = [
    {
      id: `q-${Date.now()}-1`,
      prompt: 'How many cargo pallets are stacked along the lower floor row?',
      groundTruth: String(palletCount),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object counting',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: palletRegions,
    },
    {
      id: `q-${Date.now()}-2`,
      prompt: 'What voltage rating is printed on the yellow CAUTION sign?',
      groundTruth: safetyCode,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Text recognition (OCR)',
      difficulty,
      verificationMethod: 'exact',
      evidenceRegions: [toRegion(76, 68, 220, 82, safetyCode)],
    },
    {
      id: `q-${Date.now()}-3`,
      prompt: 'What is the highest PSI reading displayed across the pressure gauges?',
      groundTruth: String(maxPsi),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: primaryTask === 'Spatial reasoning' ? 'Spatial reasoning' : 'Object identification',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: gaugeRegions,
    },
  ];

  questions.sort((a, b) => (a.taskType === primaryTask ? -1 : b.taskType === primaryTask ? 1 : 0));

  return {
    questions,
    summary: `Industrial bay (${bayCode}, ${safetyCode}) with ${gaugeCount} pressure gauges (max ${maxPsi} PSI) and ${palletCount} pallets.`,
  };
}

function buildEverydayScene(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  difficulty: DifficultyLevel,
  primaryTask: VisualTaskType
): { questions: TestQuestion[]; summary: string } {
  // Desk surface
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, 180);
  ctx.fillStyle = '#e2d5c1';
  ctx.fillRect(0, 180, W, H - 180);

  // Sticky note with code
  const noteText = `TASK-${rng.int(100, 999)}`;
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(72, 220, 150, 120);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(noteText, 147, 286);

  // Items on desk: mugs and notebooks
  const mugCount = difficulty === 'Easy' ? 2 : difficulty === 'Medium' ? 4 : 6;
  const notebookCount = difficulty === 'Easy' ? 1 : difficulty === 'Medium' ? 2 : 3;

  const mugColors = ['#dc2626', '#2563eb', '#0f766e', '#7c3aed'];
  const mugRegions: EvidenceRegion[] = [];
  for (let i = 0; i < mugCount; i++) {
    const mx = 280 + (i % 3) * 185;
    const my = i < 3 ? 250 : 420;
    const color = rng.pick(mugColors);
    ctx.fillStyle = color;
    drawRoundedRect(ctx, mx, my, 68, 76, 8);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(mx + 70, my + 38, 16, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    mugRegions.push(toRegion(mx, my, 88, 76, 'Coffee Mug'));
  }

  const notebookRegions: EvidenceRegion[] = [];
  for (let n = 0; n < notebookCount; n++) {
    const nx = 80 + n * 165;
    const ny = 450;
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, nx, ny, 120, 140, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(nx + 20, ny + 32, 80, 26);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(`NOTE #${n + 1}`, nx + 60, ny + 50);
    notebookRegions.push(toRegion(nx, ny, 120, 140, `Notebook ${n + 1}`));
  }

  const questions: TestQuestion[] = [
    {
      id: `q-${Date.now()}-1`,
      prompt: 'How many coffee mugs are resting on the desk?',
      groundTruth: String(mugCount),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object counting',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: mugRegions,
    },
    {
      id: `q-${Date.now()}-2`,
      prompt: 'What exact text is written on the yellow sticky note on the left side of the desk?',
      groundTruth: noteText,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Text recognition (OCR)',
      difficulty,
      verificationMethod: 'exact',
      evidenceRegions: [toRegion(72, 220, 150, 120, noteText)],
    },
    {
      id: `q-${Date.now()}-3`,
      prompt: 'Are the dark notebooks positioned above or below the yellow sticky note?',
      groundTruth: 'below',
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Spatial reasoning',
      difficulty,
      verificationMethod: 'normalized',
      evidenceRegions: notebookRegions,
    },
  ];

  questions.sort((a, b) => (a.taskType === primaryTask ? -1 : b.taskType === primaryTask ? 1 : 0));

  return {
    questions,
    summary: `Workspace tabletop with sticky note (${noteText}), ${mugCount} coffee mugs, and ${notebookCount} notebooks.`,
  };
}

function buildChartScene(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  difficulty: DifficultyLevel,
  primaryTask: VisualTaskType
): { questions: TestQuestion[]; summary: string } {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const quarters =
    difficulty === 'Easy'
      ? ['Q1', 'Q2', 'Q3', 'Q4']
      : difficulty === 'Medium'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
      : ['North', 'South', 'East', 'West', 'Central', 'Coastal', 'Metro'];

  const chartTitle = `Regional Throughput (${rng.int(2024, 2026)})`;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(chartTitle, 80, 66);

  // Axes
  const chartLeft = 100;
  const chartBottom = 530;
  const chartTop = 120;
  const chartWidth = 780;
  const chartHeight = chartBottom - chartTop;

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  for (let tick = 0; tick <= 5; tick++) {
    const val = tick * 20;
    const ty = chartBottom - (val / 100) * chartHeight;
    ctx.beginPath();
    ctx.moveTo(chartLeft, ty);
    ctx.lineTo(chartLeft + chartWidth, ty);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '14px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), chartLeft - 12, ty + 5);
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(chartLeft, chartTop);
  ctx.lineTo(chartLeft, chartBottom);
  ctx.lineTo(chartLeft + chartWidth, chartBottom);
  ctx.stroke();

  const values: { label: string; value: number; region: EvidenceRegion }[] = [];
  const usedValues = new Set<number>();
  const barSlot = chartWidth / quarters.length;
  const barW = Math.min(72, barSlot * 0.58);

  quarters.forEach((label, idx) => {
    let val = rng.int(18, 96);
    while (usedValues.has(val)) {
      val = rng.int(18, 96);
    }
    usedValues.add(val);

    const bh = (val / 100) * chartHeight;
    const bx = chartLeft + idx * barSlot + (barSlot - barW) / 2;
    const by = chartBottom - bh;

    ctx.fillStyle = idx % 2 === 0 ? '#3730a3' : '#4f46e5';
    drawRoundedRect(ctx, bx, by, barW, bh, 4);
    ctx.fill();

    // Value label
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(val), bx + barW / 2, by - 10);

    // X-axis label
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 15px "DM Sans", sans-serif';
    ctx.fillText(label, bx + barW / 2, chartBottom + 28);

    values.push({
      label,
      value: val,
      region: toRegion(bx, by - 28, barW, bh + 28, `${label}: ${val}`),
    });
  });

  const sorted = [...values].sort((a, b) => b.value - a.value);
  const highest = sorted[0];
  const targetSample = values[Math.floor(values.length / 2)];

  const questions: TestQuestion[] = [
    {
      id: `q-${Date.now()}-1`,
      prompt: 'How many total bars are plotted in this chart?',
      groundTruth: String(values.length),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Object counting',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: values.map((v) => v.region),
    },
    {
      id: `q-${Date.now()}-2`,
      prompt: `Which category label has the highest numeric bar value?`,
      groundTruth: highest.label,
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Scene understanding',
      difficulty,
      verificationMethod: 'normalized',
      evidenceRegions: [highest.region],
    },
    {
      id: `q-${Date.now()}-3`,
      prompt: `What exact numeric value is shown above the "${targetSample.label}" bar?`,
      groundTruth: String(targetSample.value),
      groundTruthConfirmed: true,
      groundTruthSource: 'programmatic_metadata',
      taskType: 'Text recognition (OCR)',
      difficulty,
      verificationMethod: 'numerical',
      evidenceRegions: [targetSample.region],
    },
  ];

  questions.sort((a, b) => (a.taskType === primaryTask ? -1 : b.taskType === primaryTask ? 1 : 0));

  return {
    questions,
    summary: `Bar chart "${chartTitle}" with ${values.length} bars; highest is ${highest.label} (${highest.value}).`,
  };
}

export function generateProgrammaticTest(
  category: ImageCategory,
  primaryTask: VisualTaskType,
  difficulty: DifficultyLevel,
  seed = Date.now()
): GeneratedTestBundle {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  const rng = new SeededRng(seed);
  let output: { questions: TestQuestion[]; summary: string };

  switch (category) {
    case 'Supermarket and retail':
      output = buildSupermarketScene(ctx, rng, difficulty, primaryTask);
      break;
    case 'Agriculture':
      output = buildAgricultureScene(ctx, rng, difficulty, primaryTask);
      break;
    case 'Traffic and transportation':
      output = buildTrafficScene(ctx, rng, difficulty, primaryTask);
      break;
    case 'Industrial environments':
      output = buildIndustrialScene(ctx, rng, difficulty, primaryTask);
      break;
    case 'Everyday objects':
      output = buildEverydayScene(ctx, rng, difficulty, primaryTask);
      break;
    case 'Charts and diagrams':
      output = buildChartScene(ctx, rng, difficulty, primaryTask);
      break;
  }

  const imageDataUrl = canvas.toDataURL('image/png');
  return {
    title: `${category} — ${primaryTask} (${difficulty})`,
    category,
    primaryTask,
    difficulty,
    imageDataUrl,
    imageMimeType: 'image/png',
    questions: output.questions,
    sceneSummary: output.summary,
  };
}
