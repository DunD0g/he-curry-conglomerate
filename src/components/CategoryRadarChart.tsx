"use client";

import { SCORE_CATEGORIES } from "@/lib/scoring";
import type { RestaurantWithStats } from "@/types";

interface CategoryRadarChartProps {
  primary: RestaurantWithStats["stats"]["categoryAverages"];
  secondary?: RestaurantWithStats["stats"]["categoryAverages"] | null;
  primaryLabel?: string;
  secondaryLabel?: string;
  size?: number;
}

export function CategoryRadarChart({
  primary,
  secondary = null,
  primaryLabel,
  secondaryLabel,
  size = 240,
}: CategoryRadarChartProps) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.34;
  const axes = SCORE_CATEGORIES;
  const count = axes.length;

  const pointFor = (idx: number, score: number) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(10, score)) / 10) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const buildPolygon = (
    avgs: RestaurantWithStats["stats"]["categoryAverages"]
  ) =>
    axes
      .map((axis, idx) => {
        const pt = pointFor(idx, avgs[axis.key] ?? 0);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");

  const rings = [2.5, 5, 7.5, 10];

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
      >
        {/* Concentric octagon grid rings */}
        {rings.map((ring) => {
          const pts = axes
            .map((_, idx) => {
              const p = pointFor(idx, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth={ring === 10 ? 1.2 : 0.8}
            />
          );
        })}

        {/* Axis spokes & labels */}
        {axes.map((axis, idx) => {
          const end = pointFor(idx, 10);
          const labelPt = pointFor(idx, 12.2);
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={0.8}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[#B8AC99] text-[9px] font-semibold uppercase tracking-wider"
              >
                {axis.short}
              </text>
            </g>
          );
        })}

        {/* Secondary venue polygon (Saffron Gold / Sky Blue) */}
        {secondary && (
          <polygon
            points={buildPolygon(secondary)}
            fill="rgba(56, 189, 248, 0.22)"
            stroke="#38BDF8"
            strokeWidth={2}
          />
        )}

        {/* Primary venue polygon (Spiced Crimson -> Gold) */}
        <polygon
          points={buildPolygon(primary)}
          fill="rgba(217, 56, 30, 0.32)"
          stroke="#F59E0B"
          strokeWidth={2.2}
        />

        {/* Vertex dots on primary */}
        {axes.map((axis, idx) => {
          const val = primary[axis.key];
          if (val === null) return null;
          const pt = pointFor(idx, val);
          return (
            <circle
              key={axis.key}
              cx={pt.x}
              cy={pt.y}
              r={3}
              fill="#F59E0B"
              stroke="#0B0B0E"
              strokeWidth={1.2}
            />
          );
        })}
      </svg>

      {secondary && primaryLabel && secondaryLabel && (
        <div className="flex items-center justify-center gap-4 text-[11px] mt-1">
          <span className="flex items-center gap-1.5 text-[#FDE68A] font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D9381E] border border-[#F59E0B]" />
            {primaryLabel}
          </span>
          <span className="flex items-center gap-1.5 text-sky-300 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            {secondaryLabel}
          </span>
        </div>
      )}
    </div>
  );
}
