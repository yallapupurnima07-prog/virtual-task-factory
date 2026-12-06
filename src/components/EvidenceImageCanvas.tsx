import React, { useRef, useState } from 'react';
import { Crosshair, Eye, EyeOff, Trash2 } from 'lucide-react';
import type { EvidenceRegion } from '../types';

interface EvidenceImageCanvasProps {
  imageDataUrl: string;
  alt: string;
  regions?: EvidenceRegion[];
  editable?: boolean;
  onAddRegion?: (region: EvidenceRegion) => void;
  onClearRegions?: () => void;
}

export const EvidenceImageCanvas: React.FC<EvidenceImageCanvasProps> = ({
  imageDataUrl,
  alt,
  regions = [],
  editable = false,
  onAddRegion,
  onClearRegions,
}) => {
  const [showOverlay, setShowOverlay] = useState(true);
  const [drawingMode, setDrawingMode] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    const x = Math.max(0, Math.min(1000, ((clientX - rect.left) / rect.width) * 1000));
    const y = Math.max(0, Math.min(1000, ((clientY - rect.top) / rect.height) * 1000));
    return { x: Math.round(x), y: Math.round(y) };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editable || !drawingMode) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editable || !drawingMode || !dragStart) return;
    setDragCurrent(getNormalizedCoords(e.clientX, e.clientY));
  };

  const handlePointerUp = () => {
    if (!editable || !drawingMode || !dragStart || !dragCurrent) {
      setDragStart(null);
      setDragCurrent(null);
      return;
    }
    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const width = Math.abs(dragCurrent.x - dragStart.x);
    const height = Math.abs(dragCurrent.y - dragStart.y);

    if (width > 20 && height > 20 && onAddRegion) {
      onAddRegion({
        x,
        y,
        width,
        height,
        label: 'Evidence Region',
      });
      setShowOverlay(true);
    }
    setDragStart(null);
    setDragCurrent(null);
  };

  const draftBox =
    dragStart && dragCurrent
      ? {
          x: Math.min(dragStart.x, dragCurrent.x),
          y: Math.min(dragStart.y, dragCurrent.y),
          width: Math.abs(dragCurrent.x - dragStart.x),
          height: Math.abs(dragCurrent.y - dragStart.y),
        }
      : null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="font-mono tabular-nums">
          {regions.length > 0
            ? `${regions.length} evidence region${regions.length > 1 ? 's' : ''} localized`
            : 'Full-frame visual inspection'}
        </span>

        <div className="flex items-center gap-2">
          {editable && (
            <button
              type="button"
              onClick={() => setDrawingMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                drawingMode
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'border border-slate-700 bg-[#090F1D] text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {drawingMode ? 'Drag Box on Image' : 'Mark Evidence Box'}
            </button>
          )}
          {editable && regions.length > 0 && onClearRegions && (
            <button
              type="button"
              onClick={onClearRegions}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#090F1D] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
          {regions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOverlay((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showOverlay
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                  : 'border-slate-700 bg-[#090F1D] text-slate-300 hover:text-white'
              }`}
            >
              {showOverlay ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showOverlay ? 'Hide Evidence' : 'Show Evidence'}
            </button>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`relative overflow-hidden rounded-xl border border-slate-800 bg-[#050810] workstation-grid select-none ${
          drawingMode ? 'cursor-crosshair' : ''
        }`}
      >
        <img
          src={imageDataUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          className="block w-full h-auto max-h-[460px] object-contain mx-auto"
        />

        {showOverlay &&
          regions.map((reg, idx) => (
            <div
              key={`${reg.x}-${reg.y}-${idx}`}
              style={{
                left: `${reg.x / 10}%`,
                top: `${reg.y / 10}%`,
                width: `${reg.width / 10}%`,
                height: `${reg.height / 10}%`,
              }}
              className="pointer-events-none absolute border-2 border-cyan-400 bg-cyan-400/12 shadow-[0_0_16px_rgba(34,211,238,0.28)] transition-opacity duration-200"
            >
              {reg.label && (
                <span className="absolute -top-5 left-0 bg-cyan-400 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-950 whitespace-nowrap rounded-sm shadow">
                  {reg.label}
                </span>
              )}
            </div>
          ))}

        {draftBox && (
          <div
            style={{
              left: `${draftBox.x / 10}%`,
              top: `${draftBox.y / 10}%`,
              width: `${draftBox.width / 10}%`,
              height: `${draftBox.height / 10}%`,
            }}
            className="pointer-events-none absolute border-2 border-dashed border-amber-400 bg-amber-400/20"
          />
        )}
      </div>
    </div>
  );
};
