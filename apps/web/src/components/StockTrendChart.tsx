import { useMemo, useRef, useState } from 'react';

export interface TrendPoint {
  date: string;
  total: number;
}

interface StockTrendChartProps {
  points: TrendPoint[];
  height?: number;
}

const VB_W = 100;
const VB_H = 100;
const PAD_Y = 12;

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i - 1] ?? coords[i];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function StockTrendChart({ points, height = 128 }: StockTrendChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const { coords, linePath, areaPath } = useMemo(() => {
    const values = points.map((p) => p.total);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;

    const coords = points.map((p, i) => ({
      x: points.length === 1 ? VB_W / 2 : (i / (points.length - 1)) * VB_W,
      y: VB_H - PAD_Y - (range ? (p.total - min) / range : 0.5) * (VB_H - PAD_Y * 2),
    }));

    const linePath = buildSmoothPath(coords);
    const areaPath = coords.length
      ? `${linePath} L ${coords[coords.length - 1].x} ${VB_H} L ${coords[0].x} ${VB_H} Z`
      : '';

    return { coords, linePath, areaPath };
  }, [points]);

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = containerRef.current;
    if (!el || points.length === 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const index = Math.round(ratio * (points.length - 1));
    setHoverIndex(index);
  }

  if (points.length === 0) {
    return <div style={{ height }} className="rounded-lg bg-smoke-100" />;
  }

  const active = hoverIndex !== null ? coords[hoverIndex] : null;
  const activePoint = hoverIndex !== null ? points[hoverIndex] : null;

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="relative w-full"
      onMouseMove={handleMove}
      onMouseLeave={() => setHoverIndex(null)}
    >
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id="stock-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#db2777" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#db2777" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill="url(#stock-trend-fill)" stroke="none" />
        <path
          d={linePath}
          fill="none"
          stroke="#db2777"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {active && activePoint && (
        <>
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-pink-300"
            style={{ left: `${active.x}%` }}
          />
          <div
            className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-pink-600 shadow"
            style={{ left: `${active.x}%`, top: `${active.y}%` }}
          />
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-lg bg-smoke-900 px-2.5 py-1.5 text-center text-white shadow-lg"
            style={{ left: `${Math.min(Math.max(active.x, 14), 86)}%`, top: `${active.y}%` }}
          >
            <div className="text-[11px] font-semibold tabular-nums">
              {activePoint.total.toLocaleString()}
            </div>
            <div className="text-[10px] text-smoke-300">{formatDate(activePoint.date)}</div>
          </div>
        </>
      )}
    </div>
  );
}
