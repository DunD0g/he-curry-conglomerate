"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Swords, X } from "lucide-react";
import { SCORE_CATEGORIES } from "@/lib/scoring";
import { CategoryRadarChart } from "./CategoryRadarChart";
import type { RestaurantWithStats } from "@/types";

interface CompareModalProps {
  open: boolean;
  visited: RestaurantWithStats[];
  onClose: () => void;
}

export function CompareModal({ open, visited, onClose }: CompareModalProps) {
  const [leftId, setLeftId] = useState<string>("");
  const [rightId, setRightId] = useState<string>("");

  useEffect(() => {
    if (open && visited.length >= 2) {
      setLeftId(visited[0].id);
      setRightId(visited[1].id);
    }
  }, [open, visited]);

  const left = visited.find((r) => r.id === leftId) ?? visited[0] ?? null;
  const right = visited.find((r) => r.id === rightId) ?? visited[1] ?? null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-[110] bg-black/86 backdrop-blur-md flex items-end sm:items-center justify-center p-3"
        >
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl border border-[#F59E0B]/30 bg-[#111117] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between bg-[#15151E]">
              <div className="flex items-center gap-2">
                <Swords className="w-5 h-5 text-[#F59E0B]" />
                <div>
                  <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                    Head-to-Head Audit
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
                    Compare Curry Houses
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
                aria-label="Close comparator"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-safe space-y-4">
              {visited.length < 2 || !left || !right ? (
                <div className="rounded-2xl bg-[#171720] border border-white/8 p-6 text-center">
                  <p className="font-display text-base font-bold text-[#F5EFE6]">
                    Need 2+ Visited Curry Houses
                  </p>
                  <p className="text-xs text-[#A99D8C] mt-1">
                    Rate one more Sheffield curry house from The Queue to unlock
                    full Head-to-Head Radar Comparisons!
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={left.id}
                      onChange={(e) => setLeftId(e.target.value)}
                      className="rounded-xl bg-[#1B1415] border border-[#F59E0B]/50 px-3 py-2 text-xs font-bold text-[#FDE68A] outline-none"
                    >
                      {visited.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.stats.overallAverage?.toFixed(1) ?? "—"})
                        </option>
                      ))}
                    </select>
                    <select
                      value={right.id}
                      onChange={(e) => setRightId(e.target.value)}
                      className="rounded-xl bg-[#101828] border border-sky-400/50 px-3 py-2 text-xs font-bold text-sky-200 outline-none"
                    >
                      {visited.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.stats.overallAverage?.toFixed(1) ?? "—"})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Dual 8-Axis Radar Chart */}
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 py-3 px-2">
                    <CategoryRadarChart
                      primary={left.stats.categoryAverages}
                      secondary={right.stats.categoryAverages}
                      primaryLabel={left.name}
                      secondaryLabel={right.name}
                      size={236}
                    />
                  </div>

                  {/* Category-by-Category Showdown */}
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-2">
                    <div className="grid grid-cols-3 text-[10px] uppercase tracking-wider font-bold text-[#8B8071] pb-1 border-b border-white/8">
                      <span className="truncate text-[#FDE68A]">
                        {left.name}
                      </span>
                      <span className="text-center">Category</span>
                      <span className="text-right truncate text-sky-300">
                        {right.name}
                      </span>
                    </div>

                    {SCORE_CATEGORIES.map((cat) => {
                      const lv = left.stats.categoryAverages[cat.key];
                      const rv = right.stats.categoryAverages[cat.key];
                      const leftWins = lv !== null && rv !== null && lv > rv;
                      const rightWins = lv !== null && rv !== null && rv > lv;
                      return (
                        <div
                          key={cat.key}
                          className="grid grid-cols-3 items-center text-xs py-1"
                        >
                          <span
                            className={`font-mono-num ${
                              leftWins
                                ? "font-extrabold text-[#F59E0B]"
                                : "text-[#C7BCAE]"
                            }`}
                          >
                            {lv !== null ? lv.toFixed(1) : "—"}
                            {leftWins ? " ★" : ""}
                          </span>
                          <span className="text-center text-[11px] text-[#A99D8C]">
                            {cat.short}
                          </span>
                          <span
                            className={`text-right font-mono-num ${
                              rightWins
                                ? "font-extrabold text-sky-300"
                                : "text-[#C7BCAE]"
                            }`}
                          >
                            {rightWins ? "★ " : ""}
                            {rv !== null ? rv.toFixed(1) : "—"}
                          </span>
                        </div>
                      );
                    })}

                    {/* Value & 0% Beer Comparison */}
                    <div className="pt-2 mt-1 border-t border-white/8 space-y-1.5 text-xs">
                      <div className="grid grid-cols-3 items-center">
                        <span className="font-mono-num text-[#F5EFE6]">
                          {left.stats.pricePerPoint !== null
                            ? `£${left.stats.pricePerPoint.toFixed(2)}`
                            : "—"}
                        </span>
                        <span className="text-center text-[11px] text-[#8B8071]">
                          £ / Point
                        </span>
                        <span className="text-right font-mono-num text-[#F5EFE6]">
                          {right.stats.pricePerPoint !== null
                            ? `£${right.stats.pricePerPoint.toFixed(2)}`
                            : "—"}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 items-center">
                        <span className="font-mono-num text-[#F5EFE6]">
                          {left.stats.avgZeroBeerPrice !== null
                            ? `£${left.stats.avgZeroBeerPrice.toFixed(2)}`
                            : "—"}
                        </span>
                        <span className="text-center text-[11px] text-[#8B8071]">
                          0% Pint
                        </span>
                        <span className="text-right font-mono-num text-[#F5EFE6]">
                          {right.stats.avgZeroBeerPrice !== null
                            ? `£${right.stats.avgZeroBeerPrice.toFixed(2)}`
                            : "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
