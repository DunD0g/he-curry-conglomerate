"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Beer, CheckCircle2, Dices, Flame, Trophy, X } from "lucide-react";
import { gradePrediction } from "@/lib/analytics";
import type {
  AppBootstrapPayload,
  MemberPublic,
  RestaurantWithStats,
} from "@/types";

interface BetTheLineModalProps {
  restaurant: RestaurantWithStats | null;
  members: MemberPublic[];
  activeMember: MemberPublic | null;
  onClose: () => void;
  onUpdated: (data: AppBootstrapPayload, msg: string) => void;
}

export function BetTheLineModal({
  restaurant,
  members,
  activeMember,
  onClose,
  onUpdated,
}: BetTheLineModalProps) {
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const existing = useMemo(() => {
    if (!restaurant || !activeMember) return null;
    return (
      restaurant.predictions.find((p) => p.memberId === activeMember.id) ?? null
    );
  }, [restaurant, activeMember]);

  const [score, setScore] = useState(7.0);
  const [price, setPrice] = useState("40");
  const [wipes, setWipes] = useState(true);
  const [zeroOverFour, setZeroOverFour] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!restaurant) return;
    if (existing) {
      setScore(existing.predictedScore);
      setPrice(String(existing.predictedPrice));
      setWipes(existing.predictedWipes);
      setZeroOverFour(existing.predictedZeroOverFour);
    } else {
      setScore(7.0);
      setPrice(restaurant.isByob ? "32" : "42");
      setWipes(true);
      setZeroOverFour(!restaurant.isByob);
    }
  }, [restaurant, existing]);

  if (!restaurant) return null;

  const isSettled =
    restaurant.status === "visited" && restaurant.stats.overallAverage !== null;

  const consensus = (() => {
    const preds = restaurant.predictions;
    if (preds.length === 0) return null;
    const avgScore =
      preds.reduce((s, p) => s + p.predictedScore, 0) / preds.length;
    const avgPrice =
      preds.reduce((s, p) => s + p.predictedPrice, 0) / preds.length;
    const wipesPct = Math.round(
      (preds.filter((p) => p.predictedWipes).length / preds.length) * 100
    );
    const overFourPct = Math.round(
      (preds.filter((p) => p.predictedZeroOverFour).length / preds.length) * 100
    );
    return { avgScore, avgPrice, wipesPct, overFourPct };
  })();

  const handleLockBet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember || isSettled) return;
    setSaving(true);
    try {
      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurant.id,
          memberId: activeMember.id,
          predictedScore: score,
          predictedPrice: Number(price) || 40,
          predictedWipes: wipes,
          predictedZeroOverFour: zeroOverFour,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        onUpdated(
          json.data,
          `${activeMember.shortName} locked in their Bet the Line slip for ${restaurant.name}!`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        onClick={onClose}
        className="fixed inset-0 z-[115] bg-black/86 backdrop-blur-md flex items-end sm:items-center justify-center p-3"
      >
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 50, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-3xl border border-[#F59E0B]/35 bg-[#121218] shadow-2xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between bg-[#161620]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Dices className="w-5 h-5 text-[#F59E0B] shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                  {isSettled ? "Market Settled" : "Pre-Curry Prediction Market"}
                </p>
                <h2 className="font-display text-lg font-bold text-[#F5EFE6] truncate">
                  Bet the Line · {restaurant.name}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
              aria-label="Close prediction market"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 pb-safe space-y-4">
            {/* Live Council Consensus Line */}
            {consensus && (
              <div className="rounded-2xl bg-[#1A1612] border border-[#F59E0B]/35 p-3.5">
                <p className="text-[10px] uppercase tracking-wider font-bold text-[#F59E0B] mb-2">
                  Council Consensus Line ({restaurant.predictions.length}/
                  {members.length} Slips In)
                </p>
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="rounded-xl bg-black/40 p-2">
                    <span className="font-mono-num text-sm font-extrabold text-[#F5EFE6] block">
                      {consensus.avgScore.toFixed(1)}
                    </span>
                    <span className="text-[9px] text-[#A99D8C]">Score</span>
                  </div>
                  <div className="rounded-xl bg-black/40 p-2">
                    <span className="font-mono-num text-sm font-extrabold text-[#FDE68A] block">
                      £{consensus.avgPrice.toFixed(0)}
                    </span>
                    <span className="text-[9px] text-[#A99D8C]">Per Head</span>
                  </div>
                  <div className="rounded-xl bg-black/40 p-2">
                    <span className="font-mono-num text-sm font-extrabold text-emerald-300 block">
                      {consensus.wipesPct}%
                    </span>
                    <span className="text-[9px] text-[#A99D8C]">Wipes Yes</span>
                  </div>
                  <div className="rounded-xl bg-black/40 p-2">
                    <span className="font-mono-num text-sm font-extrabold text-red-300 block">
                      {consensus.overFourPct}%
                    </span>
                    <span className="text-[9px] text-[#A99D8C]">0% ≥£4</span>
                  </div>
                </div>
              </div>
            )}

            {/* Place / Edit Your Slip (while queued!) */}
            {!isSettled && activeMember && (
              <form
                onSubmit={handleLockBet}
                className="rounded-2xl bg-[#171721] border border-white/10 p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5EFE6]">
                    {activeMember.name}&apos;s Prediction Slip
                  </span>
                  <span className="text-[10px] text-[#8B8071]">
                    Max 100 Bookie Pts
                  </span>
                </div>

                {/* 1. Predicted Score */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#C7BCAE]">
                      Final Conglomerate Score (40 pts)
                    </span>
                    <span className="font-mono-num font-extrabold text-[#F59E0B] text-sm">
                      {score.toFixed(1)} / 10
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    className="cult-slider"
                  />
                </div>

                {/* 2. Predicted Price Per Person */}
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0D0D14] border border-white/8 px-3 py-2">
                  <span className="text-xs text-[#C7BCAE]">
                    Price per person (25 pts)
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[#F59E0B] font-bold text-sm">£</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={10}
                      max={120}
                      step={0.5}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-20 rounded-lg bg-[#191924] border border-white/15 px-2 py-1 text-right font-mono-num text-sm font-bold text-[#F5EFE6] outline-none"
                    />
                  </div>
                </div>

                {/* 3. Hot Wipes Call */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-[#A99D8C] block">
                    Hot Wipes Provided? (20 pts)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setWipes(true)}
                      className={`py-2 rounded-xl border text-xs font-bold ${
                        wipes
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                          : "bg-[#0D0D14] border-white/10 text-[#9E9384]"
                      }`}
                    >
                      Yes — Wipes ✅
                    </button>
                    <button
                      type="button"
                      onClick={() => setWipes(false)}
                      className={`py-2 rounded-xl border text-xs font-bold ${
                        !wipes
                          ? "bg-red-600/25 border-red-500 text-red-300"
                          : "bg-[#0D0D14] border-white/10 text-[#9E9384]"
                      }`}
                    >
                      NO WIPES ❌
                    </button>
                  </div>
                </div>

                {/* 4. 0% Beer Over/Under £4 */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-[#A99D8C] flex items-center gap-1">
                    <Beer className="w-3 h-3 text-[#F59E0B]" />
                    0% Pint Over/Under £4.00? (15 pts)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setZeroOverFour(true)}
                      className={`py-2 rounded-xl border text-xs font-bold ${
                        zeroOverFour
                          ? "bg-[#D9381E]/25 border-[#D9381E] text-[#FCA5A5]"
                          : "bg-[#0D0D14] border-white/10 text-[#9E9384]"
                      }`}
                    >
                      Over £4.00 🚨
                    </button>
                    <button
                      type="button"
                      onClick={() => setZeroOverFour(false)}
                      className={`py-2 rounded-xl border text-xs font-bold ${
                        !zeroOverFour
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                          : "bg-[#0D0D14] border-white/10 text-[#9E9384]"
                      }`}
                    >
                      Under £4.00 🍺
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D9381E] text-[#0B0B0E] font-display font-extrabold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Flame className="w-4 h-4" />
                  {saving
                    ? "Locking Slip..."
                    : existing
                    ? "Update My Prediction"
                    : "Lock In Bet the Line"}
                </button>
              </form>
            )}

            {/* All Locked-In Slips (with Graded Bookie Points if Settled!) */}
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#A99D8C] px-1">
                {isSettled ? "Settled Bookie Payouts" : "Locked-In Council Slips"}
              </p>
              {restaurant.predictions.length === 0 ? (
                <p className="text-xs text-[#7D7366] text-center py-4">
                  No slips placed yet — be the first to call the line!
                </p>
              ) : (
                restaurant.predictions
                  .map((p) => ({
                    p,
                    graded: gradePrediction(p, restaurant),
                  }))
                  .sort(
                    (a, b) =>
                      (b.graded?.totalPoints ?? 0) -
                      (a.graded?.totalPoints ?? 0)
                  )
                  .map(({ p, graded }) => {
                    const m = memberMap.get(p.memberId);
                    return (
                      <div
                        key={p.id}
                        className="rounded-2xl bg-[#16161F] border border-white/8 p-3 flex items-center gap-3"
                      >
                        {m?.avatarImage ? (
                          <img
                            src={m.avatarImage}
                            alt={m.name}
                            className="w-10 h-10 rounded-xl object-cover border border-[#F59E0B]/40 shrink-0"
                          />
                        ) : (
                          <span className="text-xl">{m?.avatarEmoji ?? "🌶️"}</span>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#F5EFE6]">
                              {m?.name ?? p.memberId}
                            </span>
                            {graded ? (
                              <span className="font-mono-num text-xs font-extrabold px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#FDE68A] flex items-center gap-1">
                                <Trophy className="w-3 h-3 text-[#F59E0B]" />
                                {graded.totalPoints} pts
                              </span>
                            ) : (
                              <span className="text-[10px] text-emerald-300 flex items-center gap-0.5 font-semibold">
                                <CheckCircle2 className="w-3 h-3" /> Locked
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1 text-[10px] font-mono-num text-[#C7BCAE]">
                            <span className="px-1.5 py-0.5 rounded bg-white/6">
                              Score: {p.predictedScore.toFixed(1)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/6">
                              £{p.predictedPrice} pp
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/6">
                              {p.predictedWipes ? "Wipes ✅" : "No Wipes ❌"}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/6">
                              0% {p.predictedZeroOverFour ? "≥£4" : "<£4"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
