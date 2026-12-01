"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronUp,
  Crown,
  Dices,
  Flame,
  MapPin,
  Plus,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import type {
  AppBootstrapPayload,
  MemberPublic,
  RestaurantWithStats,
} from "@/types";

export const SHEFFIELD_AREAS = [
  { name: "Ecclesall Road", postcode: "S11 8TD", lat: 53.3688, lng: -1.4998 },
  { name: "Glossop Road / Broomhill", postcode: "S10 2GW", lat: 53.3795, lng: -1.4882 },
  { name: "Hillsborough", postcode: "S6 4HA", lat: 53.4041, lng: -1.5037 },
  { name: "Kelham Island", postcode: "S3 8RY", lat: 53.3894, lng: -1.4741 },
  { name: "London Road", postcode: "S2 4LA", lat: 53.3698, lng: -1.4748 },
  { name: "City Centre", postcode: "S1 4BS", lat: 53.3811, lng: -1.4701 },
];

interface QueueTabProps {
  restaurants: RestaurantWithStats[];
  members: MemberPublic[];
  activeMember: MemberPublic | null;
  onDataUpdated: (data: AppBootstrapPayload, toastMsg?: string) => void;
  onSelectDossier: (r: RestaurantWithStats) => void;
  onGraduateAndBallot: (r: RestaurantWithStats) => void;
  onOpenAddModal: () => void;
}

const WHEEL_COLORS = [
  "#D9381E",
  "#B45309",
  "#991B1B",
  "#D97706",
  "#7F1D1D",
  "#C2410C",
  "#A16207",
];

export function QueueTab({
  restaurants,
  members,
  activeMember,
  onDataUpdated,
  onSelectDossier,
  onGraduateAndBallot,
  onOpenAddModal,
}: QueueTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [weightByUpvotes, setWeightByUpvotes] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [winner, setWinner] = useState<RestaurantWithStats | null>(null);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const queued = useMemo(() => {
    return restaurants
      .filter((r) => r.status === "queued")
      .sort((a, b) => b.upvoteCount - a.upvoteCount);
  }, [restaurants]);

  const handleToggleUpvote = async (restaurant: RestaurantWithStats) => {
    if (!activeMember || busyId) return;
    setBusyId(restaurant.id);
    try {
      const res = await fetch(`/api/restaurants/${restaurant.id}/upvote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: activeMember.id }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        onDataUpdated(
          json.data,
          json.upvoted
            ? `${activeMember.shortName} backed ${restaurant.name} for next conclave.`
            : undefined
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSpinWheel = () => {
    if (spinning || queued.length === 0) return;
    setSpinning(true);
    setWinner(null);

    // Build weighted or uniform ticket pool
    const pool: RestaurantWithStats[] = [];
    for (const r of queued) {
      const weight = weightByUpvotes ? Math.max(1, r.upvoteCount + 1) : 1;
      for (let i = 0; i < weight; i++) pool.push(r);
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const chosenIdx = queued.findIndex((r) => r.id === chosen.id);

    const sliceDeg = 360 / queued.length;
    // Pointer sits at top (0deg). Slice i center is at i*sliceDeg + sliceDeg/2 clockwise.
    const targetSliceCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const desiredFinalAngle = (360 - targetSliceCenter) % 360;
    const currentMod = wheelRotation % 360;
    const delta = (desiredFinalAngle - currentMod + 360) % 360;
    const nextRotation = wheelRotation + 360 * 6 + delta;

    setWheelRotation(nextRotation);
    setTimeout(() => {
      setSpinning(false);
      setWinner(chosen);
    }, 3900);
  };

  // Build SVG conic gradient string for the wheel
  const wheelGradient = useMemo(() => {
    if (queued.length === 0) return "#1B1B24";
    const step = 360 / queued.length;
    const stops = queued.map((_, idx) => {
      const color = WHEEL_COLORS[idx % WHEEL_COLORS.length];
      return `${color} ${idx * step}deg ${(idx + 1) * step}deg`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [queued]);

  return (
    <div className="space-y-4 pb-28">
      {/* Shopping List Banner + Randomizer CTA */}
      <div className="cult-card rounded-3xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-display uppercase tracking-[0.24em] text-[#F59E0B] font-bold">
              The Shopping List
            </p>
            <h2 className="font-display text-xl font-extrabold text-[#F5EFE6] mt-0.5">
              Unvisited Sheffield Targets
            </h2>
            <p className="text-xs text-[#A99D8C] mt-1">
              Upvote spots to crown the #1 Next Target, or let the Wheel of
              Spice decide.
            </p>
          </div>
          <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#F59E0B] shrink-0">
            {queued.length} queued
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={queued.length === 0}
            onClick={() => {
              setWinner(null);
              setWheelOpen(true);
            }}
            className="py-3 px-3 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#0B0B0E] font-display font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_6px_22px_rgba(245,158,11,0.35)] active:scale-[0.98] transition disabled:opacity-45"
          >
            <Dices className="w-4 h-4" />
            Wheel of Spice
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="py-3 px-3 rounded-2xl bg-[#1C1C26] border border-white/15 text-[#F5EFE6] font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
          >
            <Plus className="w-4 h-4 text-[#F59E0B]" />
            Nominate Spot
          </button>
        </div>
      </div>

      {/* Queue List */}
      {queued.length === 0 ? (
        <div className="cult-card rounded-3xl p-8 text-center">
          <Sparkles className="w-8 h-8 text-[#F59E0B] mx-auto mb-2" />
          <p className="font-display text-base font-bold text-[#F5EFE6]">
            Every Target Conquered!
          </p>
          <p className="text-xs text-[#A99D8C] mt-1">
            Nominate another Sheffield curry house to refill the Shopping List.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {queued.map((restaurant, idx) => {
            const isTopTarget = idx === 0 && restaurant.upvoteCount > 0;
            const hasUpvoted = Boolean(
              activeMember &&
                restaurant.upvoteMemberIds.includes(activeMember.id)
            );
            const nominator = restaurant.nominatedById
              ? memberMap.get(restaurant.nominatedById)
              : null;

            return (
              <motion.article
                key={restaurant.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-3xl p-4 transition ${
                  isTopTarget
                    ? "bg-gradient-to-br from-[#241C11] via-[#17161E] to-[#141419] border border-[#F59E0B]/55 shadow-[0_12px_32px_rgba(245,158,11,0.16)]"
                    : "cult-card"
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Live Upvote Button */}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    disabled={busyId === restaurant.id}
                    onClick={() => void handleToggleUpvote(restaurant)}
                    className={`w-14 py-2.5 rounded-2xl border flex flex-col items-center justify-center shrink-0 transition ${
                      hasUpvoted
                        ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B] shadow-[0_0_14px_rgba(245,158,11,0.3)]"
                        : "bg-[#0D0D13] border-white/12 text-[#A99D8C] hover:border-[#F59E0B]/40"
                    }`}
                  >
                    <ChevronUp className="w-5 h-5 -mb-0.5" />
                    <span className="font-mono-num text-base font-extrabold leading-none">
                      {restaurant.upvoteCount}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider mt-0.5">
                      {hasUpvoted ? "Voted" : "Vote"}
                    </span>
                  </motion.button>

                  {/* Restaurant Details */}
                  <div
                    onClick={() => onSelectDossier(restaurant)}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      {isTopTarget && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#0B0B0E]">
                          <Crown className="w-3 h-3" /> #1 Next Target
                        </span>
                      )}
                      {restaurant.isByob && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                          BYOB
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-[#F5EFE6] leading-snug">
                      {restaurant.name}
                    </h3>
                    <p className="text-xs text-[#A99D8C] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-[#F59E0B] shrink-0" />
                      {restaurant.area} · {restaurant.postcode}
                    </p>

                    {restaurant.signatureDish && (
                      <p className="text-xs text-[#D5C9B8] mt-1.5 flex items-start gap-1.5">
                        <Utensils className="w-3.5 h-3.5 text-[#D9381E] shrink-0 mt-0.5" />
                        <span className="line-clamp-2">
                          {restaurant.signatureDish}
                        </span>
                      </p>
                    )}

                    <div className="flex items-center justify-between mt-2 text-[11px] text-[#8B8071]">
                      <span>
                        Nominated by{" "}
                        <strong className="text-[#C7BCAE]">
                          {nominator?.name ?? "Council"}
                        </strong>
                      </span>
                      {restaurant.upvoteMemberIds.length > 0 && (
                        <span>
                          {restaurant.upvoteMemberIds
                            .map((id) => memberMap.get(id)?.avatarEmoji ?? "🌶️")
                            .join(" ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Graduate to Visited CTA */}
                <div className="mt-3.5 pt-3 border-t border-white/8">
                  <button
                    type="button"
                    onClick={() => onGraduateAndBallot(restaurant)}
                    className="w-full py-2.5 px-3 rounded-2xl bg-[#D9381E]/18 hover:bg-[#D9381E]/28 border border-[#D9381E]/50 text-xs font-bold text-[#F5EFE6] flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <Flame className="w-4 h-4 text-[#F59E0B]" />
                    We Ate Here — Summon Council
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* THE WHEEL OF SPICE MODAL */}
      <AnimatePresence>
        {wheelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !spinning && setWheelOpen(false)}
            className="fixed inset-0 z-[112] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#F59E0B]/35 bg-[#121218] p-5 text-center shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="text-left">
                  <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                    Council Tie-Breaker
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#F5EFE6]">
                    The Wheel of Spice
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => setWheelOpen(false)}
                  className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
                  aria-label="Close wheel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Weight by upvotes toggle */}
              <div className="flex items-center justify-center gap-2 mb-4">
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => setWeightByUpvotes(!weightByUpvotes)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    weightByUpvotes
                      ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#FDE68A]"
                      : "bg-white/6 border-white/15 text-[#A99D8C]"
                  }`}
                >
                  {weightByUpvotes
                    ? "⚖️ Weighted by Council Upvotes: ON"
                    : "🎲 Pure Equal Chaos Mode"}
                </button>
              </div>

              {/* Spinning Wheel */}
              <div className="relative w-64 h-64 mx-auto my-3">
                {/* Pointer Arrow */}
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#F59E0B] drop-shadow-[0_4px_10px_rgba(245,158,11,0.8)]" />

                <motion.div
                  animate={{ rotate: wheelRotation }}
                  transition={{
                    duration: 3.8,
                    ease: [0.14, 0.88, 0.2, 1],
                  }}
                  style={{ background: wheelGradient }}
                  className="w-full h-full rounded-full border-4 border-[#F59E0B] shadow-[0_0_40px_rgba(217,56,30,0.45)] relative overflow-hidden"
                >
                  {queued.map((r, idx) => {
                    const sliceDeg = 360 / queued.length;
                    const angle = idx * sliceDeg + sliceDeg / 2;
                    return (
                      <div
                        key={r.id}
                        style={{
                          transform: `rotate(${angle}deg)`,
                        }}
                        className="absolute inset-0 flex items-start justify-center pt-5 pointer-events-none"
                      >
                        <span className="text-[10px] font-extrabold text-[#F5EFE6] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] max-w-[78px] truncate bg-black/35 px-1.5 py-0.5 rounded">
                          {r.name}
                        </span>
                      </div>
                    );
                  })}
                </motion.div>

                {/* Center Seal Hub */}
                <div className="absolute inset-0 m-auto w-16 h-16 rounded-full border-2 border-[#F59E0B] bg-[#0B0B0E] overflow-hidden shadow-xl z-10 flex items-center justify-center">
                  <img
                    src="/images/wax-seal.jpg"
                    alt="Hub Seal"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Winner Reveal */}
              <AnimatePresence mode="wait">
                {winner ? (
                  <motion.div
                    key={winner.id}
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="mt-4 rounded-2xl bg-[#1D1512] border border-[#F59E0B]/55 p-3.5 space-y-2"
                  >
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#F59E0B] font-bold">
                      Destiny Has Spoken
                    </p>
                    <h4 className="font-display text-xl font-extrabold text-[#F5EFE6]">
                      {winner.name}
                    </h4>
                    <p className="text-xs text-[#B8AC99]">
                      {winner.area} · {winner.postcode}
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleSpinWheel}
                        className="py-2.5 rounded-xl bg-white/8 text-xs font-bold text-[#F5EFE6]"
                      >
                        Spin Again
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWheelOpen(false);
                          onGraduateAndBallot(winner);
                        }}
                        className="py-2.5 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white"
                      >
                        Summon Council
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="spin-btn" className="mt-4">
                    <button
                      type="button"
                      disabled={spinning}
                      onClick={handleSpinWheel}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D9381E] text-[#0B0B0E] font-display font-extrabold uppercase tracking-wider text-sm shadow-lg active:scale-[0.98] transition disabled:opacity-60"
                    >
                      {spinning
                        ? "Consulting the Spice Oracle..."
                        : "Spin the Wheel of Spice"}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
