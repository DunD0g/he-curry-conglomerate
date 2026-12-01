"use client";

import { motion } from "framer-motion";
import { getVerdictLabel } from "@/lib/scoring";

interface RadialScoreRingProps {
  score: number | null;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function RadialScoreRing({
  score,
  size = 68,
  strokeWidth = 5,
  label,
}: RadialScoreRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalized = score !== null ? Math.max(0, Math.min(10, score)) / 10 : 0;
  const dashOffset = circumference * (1 - normalized);

  const color =
    score === null
      ? "#525263"
      : score >= 8
      ? "#F59E0B"
      : score >= 6.5
      ? "#FB923C"
      : score >= 5
      ? "#D9381E"
      : "#991B1B";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          style={{
            filter: `drop-shadow(0 0 6px ${color}88)`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono-num font-bold text-[#F5EFE6] text-base leading-none">
          {score !== null ? score.toFixed(1) : "—"}
        </span>
        {label && (
          <span className="text-[9px] uppercase tracking-wider text-[#A99D8C] mt-0.5">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

export function WaxSealVerdict({
  score,
  compact = false,
}: {
  score: number | null;
  compact?: boolean;
}) {
  const verdict = getVerdictLabel(score);

  const tierStyles: Record<typeof verdict.tier, string> = {
    legendary:
      "bg-gradient-to-br from-[#F59E0B] via-[#D9381E] to-[#991B1B] border-[#FDE68A] text-[#F5EFE6] shadow-[0_0_20px_rgba(245,158,11,0.45)]",
    blessed:
      "bg-gradient-to-br from-[#D9381E] to-[#881337] border-[#F59E0B]/80 text-[#F5EFE6] shadow-[0_0_16px_rgba(217,56,30,0.4)]",
    solid:
      "bg-gradient-to-br from-[#B91C1C] to-[#450A0A] border-[#F59E0B]/50 text-[#F5EFE6]",
    mid: "bg-[#261818] border-[#D9381E]/45 text-[#F5C6A5]",
    banished: "bg-[#1F1215] border-red-500/60 text-red-300",
    unrated: "bg-[#1C1C24] border-white/15 text-[#A99D8C]",
  };

  return (
    <motion.div
      initial={{ scale: 1.3, rotate: -10, opacity: 0 }}
      animate={{ scale: 1, rotate: -2, opacity: 1 }}
      transition={{ type: "spring", stiffness: 360, damping: 20 }}
      className={`inline-flex items-center gap-1.5 rounded-full border font-display uppercase tracking-widest ${
        compact ? "px-2.5 py-0.5 text-[10px]" : "px-3 py-1 text-[11px]"
      } font-bold ${tierStyles[verdict.tier]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
      {verdict.title}
    </motion.div>
  );
}
