"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Beer,
  Calendar,
  CheckCircle2,
  Flame,
  MapPin,
  Scale,
  Share2,
  Sparkles,
  Trophy,
  Utensils,
  X,
} from "lucide-react";
import { GINGER_BEER_OPTIONS, SCORE_CATEGORIES } from "@/lib/scoring";
import { RadialScoreRing, WaxSealVerdict } from "./RadialScoreRing";
import type { MemberPublic, RestaurantWithStats } from "@/types";

interface RestaurantDossierModalProps {
  restaurant: RestaurantWithStats | null;
  members: MemberPublic[];
  activeMemberId: string | null;
  onClose: () => void;
  onOpenBallot: (restaurant: RestaurantWithStats) => void;
  onGraduate?: (restaurant: RestaurantWithStats) => void;
  onShareText?: (text: string, label: string) => void;
}

export function RestaurantDossierModal({
  restaurant,
  members,
  activeMemberId,
  onClose,
  onOpenBallot,
  onGraduate,
  onShareText,
}: RestaurantDossierModalProps) {
  if (!restaurant) return null;

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const myBallot = restaurant.ballots.find((b) => b.memberId === activeMemberId);
  const { stats } = restaurant;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[104] bg-black/82 backdrop-blur-md flex items-end sm:items-center justify-center"
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", stiffness: 330, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg max-h-[91dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#F59E0B]/28 bg-[#111117] shadow-2xl overflow-hidden"
        >
          {/* Top Dossier Header */}
          <div className="px-5 pt-5 pb-4 border-b border-white/8 bg-gradient-to-b from-[#1B1416] to-[#111117]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <WaxSealVerdict score={stats.overallAverage} compact />
                  {restaurant.isByob && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                      BYOB
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#F5EFE6] leading-tight">
                  {restaurant.name}
                </h2>
                <p className="text-xs text-[#A99D8C] flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                  {restaurant.address}
                </p>
                {restaurant.visitDate && (
                  <p className="text-[11px] text-[#8B8071] flex items-center gap-1 mt-0.5">
                    <Calendar className="w-3 h-3 text-[#F59E0B]" />
                    Council Conclave: {restaurant.visitDate}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/8 text-[#A99D8C] hover:text-[#F5EFE6]"
                  aria-label="Close dossier"
                >
                  <X className="w-4 h-4" />
                </button>
                {restaurant.status === "visited" && (
                  <RadialScoreRing
                    score={stats.overallAverage}
                    size={66}
                    label="AVG"
                  />
                )}
              </div>
            </div>

            {/* Quick Audit Badges */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              {stats.avgPricePerPerson !== null && (
                <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-white/6 border border-white/10 text-[#F5EFE6]">
                  £{stats.avgPricePerPerson.toFixed(0)} pp
                </span>
              )}
              {stats.pricePerPoint !== null && (
                <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#FDE68A]">
                  £{stats.pricePerPoint.toFixed(2)} / pt
                </span>
              )}
              {stats.noWipesViolations > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-600/25 border border-red-500/50 text-red-300 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> NO WIPES VIOLATION
                </span>
              )}
              {stats.hotWipesConfirmations > 0 &&
                stats.noWipesViolations === 0 && (
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Hot Wipes Confirmed
                  </span>
                )}
              {stats.avgZeroBeerPrice !== null && (
                <span
                  className={`text-[11px] font-mono-num font-semibold px-2.5 py-1 rounded-full border flex items-center gap-1 ${
                    stats.avgZeroBeerPrice >= 4
                      ? "bg-[#D9381E]/20 border-[#D9381E]/50 text-[#FCA5A5]"
                      : "bg-white/6 border-white/10 text-[#F5EFE6]"
                  }`}
                >
                  <Beer className="w-3 h-3" /> 0%: £
                  {stats.avgZeroBeerPrice.toFixed(2)}
                </span>
              )}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Sheffield Dossier & Trivia */}
            {(restaurant.signatureDish || restaurant.triviaFact) && (
              <div className="rounded-2xl bg-[#171720] border border-[#F59E0B]/20 p-3.5 space-y-2">
                {restaurant.signatureDish && (
                  <div className="flex items-start gap-2">
                    <Utensils className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
                    <p className="text-xs text-[#F5EFE6]">
                      <span className="text-[#A99D8C] uppercase text-[10px] tracking-wider block">
                        Signature Dish Intel
                      </span>
                      {restaurant.signatureDish}
                    </p>
                  </div>
                )}
                {restaurant.triviaFact && (
                  <p className="text-xs text-[#C7BCAE] leading-relaxed border-t border-white/6 pt-2">
                    {restaurant.triviaFact}
                  </p>
                )}
              </div>
            )}

            {restaurant.status === "visited" && (
              <>
                {/* Council Quorum Seat Tracker */}
                <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                      {stats.ballotsCast}/{stats.totalCouncil} Council Ballots Cast
                    </span>
                    <span className="text-[11px] text-[#8B8071]">
                      {stats.ballotsCast === stats.totalCouncil
                        ? "Full Quorum Reached"
                        : `Awaiting ${stats.totalCouncil - stats.ballotsCast} more`}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {members.map((m) => {
                      const b = restaurant.ballots.find(
                        (x) => x.memberId === m.id
                      );
                      const avg = stats.memberScores.find(
                        (s) => s.memberId === m.id
                      )?.average;
                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl p-2 text-center border ${
                            b
                              ? "bg-[#D9381E]/15 border-[#D9381E]/45"
                              : "bg-[#0D0D13] border-white/6 opacity-55"
                          }`}
                        >
                          <div className="text-base leading-none mb-1">
                            {m.avatarEmoji}
                          </div>
                          <div className="text-[10px] font-bold text-[#F5EFE6] truncate">
                            {m.shortName}
                          </div>
                          <div className="font-mono-num text-[11px] font-extrabold text-[#F59E0B] mt-0.5">
                            {avg !== undefined ? avg.toFixed(1) : "—"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Member Breakdown: Harshest Critic, Most Generous, Controversy Meter */}
                {stats.ballotsCast > 0 && (
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-3">
                    <h3 className="text-xs font-display uppercase tracking-widest text-[#F5EFE6] font-bold flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-[#F59E0B]" />
                      Council Breakdown & Controversy
                    </h3>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#0D0D13] border border-white/8 p-2.5">
                        <span className="text-[10px] uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                          <Trophy className="w-3 h-3" /> Most Generous
                        </span>
                        <p className="text-sm font-bold text-[#F5EFE6] mt-0.5 truncate">
                          {stats.mostGenerous?.memberName ?? "—"}
                        </p>
                        <p className="font-mono-num text-xs text-[#F59E0B]">
                          {stats.mostGenerous
                            ? `${stats.mostGenerous.average.toFixed(2)} / 10`
                            : "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#0D0D13] border border-white/8 p-2.5">
                        <span className="text-[10px] uppercase tracking-wider text-red-400 flex items-center gap-1">
                          <Flame className="w-3 h-3" /> Harshest Critic
                        </span>
                        <p className="text-sm font-bold text-[#F5EFE6] mt-0.5 truncate">
                          {stats.harshestCritic?.memberName ?? "—"}
                        </p>
                        <p className="font-mono-num text-xs text-[#FCA5A5]">
                          {stats.harshestCritic
                            ? `${stats.harshestCritic.average.toFixed(2)} / 10`
                            : "—"}
                        </p>
                      </div>
                    </div>

                    {/* Controversy Meter */}
                    <div className="rounded-xl bg-[#0D0D13] border border-white/8 p-2.5">
                      <div className="flex items-center justify-between text-[11px] mb-1.5">
                        <span className="text-[#A99D8C] uppercase tracking-wider font-semibold">
                          Controversy Meter
                        </span>
                        <span className="font-bold text-[#F59E0B]">
                          {stats.controversyLabel} ({stats.controversyScore}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(8, stats.controversyScore)}%` }}
                          transition={{ duration: 0.7 }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-[#F59E0B] to-[#D9381E]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 8 Category Averages */}
                {stats.ballotsCast > 0 && (
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-2.5">
                    <h3 className="text-xs font-display uppercase tracking-widest text-[#F5EFE6] font-bold">
                      8-Category Official Average
                    </h3>
                    {SCORE_CATEGORIES.map((cat) => {
                      const val = stats.categoryAverages[cat.key];
                      const pct = val !== null ? (val / 10) * 100 : 0;
                      return (
                        <div key={cat.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#C7BCAE]">{cat.label}</span>
                            <span className="font-mono-num font-bold text-[#F5EFE6]">
                              {val !== null ? val.toFixed(1) : "—"}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.65 }}
                              className="h-full rounded-full bg-gradient-to-r from-[#D9381E] to-[#F59E0B]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Individual Ballot Transcripts */}
                {restaurant.ballots.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-display uppercase tracking-widest text-[#A99D8C] font-bold px-1">
                      Sealed Individual Ballots
                    </h3>
                    {restaurant.ballots.map((b) => {
                      const m = memberMap.get(b.memberId);
                      const gingerBadge = GINGER_BEER_OPTIONS.find(
                        (o) => o.value === b.gingerBeerStatus
                      )?.badge;
                      return (
                        <div
                          key={b.id}
                          className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 min-w-0">
                              {m?.isWoody ? (
                                <img
                                  src="/images/woody-liam-curry.jpg"
                                  alt={m.name}
                                  className="w-8 h-8 rounded-lg object-cover border border-[#F59E0B]/40"
                                />
                              ) : (
                                <span className="text-lg">
                                  {m?.avatarEmoji ?? "🌶️"}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#F5EFE6] leading-tight">
                                  {m?.name ?? b.memberId}
                                </p>
                                <p className="text-[11px] text-[#F59E0B] truncate">
                                  {m?.nickname}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono-num text-base font-extrabold text-[#F5EFE6] bg-[#D9381E]/20 border border-[#D9381E]/40 px-2.5 py-1 rounded-xl">
                              {(
                                (b.ambience +
                                  b.price +
                                  b.service +
                                  b.starters +
                                  b.mains +
                                  b.popadoms +
                                  b.afterCare +
                                  b.drinks) /
                                8
                              ).toFixed(2)}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            {b.pricePerPerson !== null && (
                              <span className="px-2 py-0.5 rounded-full bg-white/8 text-[#F5EFE6] font-mono-num">
                                £{b.pricePerPerson} pp
                              </span>
                            )}
                            {b.hotWipesProvided === false && (
                              <span className="px-2 py-0.5 rounded-full bg-red-600/25 text-red-300 font-bold">
                                NO WIPES ❌
                              </span>
                            )}
                            {b.hotWipesProvided === true && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                                Hot Wipes ✅
                              </span>
                            )}
                            {b.zeroBeerPrice !== null && (
                              <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#FDE68A] font-mono-num">
                                0%: £{b.zeroBeerPrice.toFixed(2)}
                              </span>
                            )}
                            {gingerBadge && b.gingerBeerStatus !== "untested" && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200">
                                {gingerBadge}
                              </span>
                            )}
                          </div>

                          {(b.afterCareNote || b.drinksNote || b.overallNotes) && (
                            <div className="text-xs text-[#C7BCAE] space-y-1 pt-1 border-t border-white/6">
                              {b.afterCareNote && (
                                <p>
                                  <strong className="text-[#A99D8C]">
                                    After care:
                                  </strong>{" "}
                                  {b.afterCareNote}
                                </p>
                              )}
                              {b.drinksNote && (
                                <p>
                                  <strong className="text-[#A99D8C]">
                                    Drinks:
                                  </strong>{" "}
                                  {b.drinksNote}
                                </p>
                              )}
                              {b.overallNotes && <p>{b.overallNotes}</p>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sticky Action Footer */}
          <div className="p-4 pb-safe border-t border-white/10 bg-[#14141C] flex items-center gap-2">
            {restaurant.status === "visited" ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenBallot(restaurant)}
                  className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-[#F5EFE6] font-display font-bold uppercase tracking-wider text-sm shadow-[0_8px_24px_rgba(217,56,30,0.4)] active:scale-[0.98] transition flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-[#FDE68A]" />
                  {myBallot ? "Edit My Ballot" : "Cast My Ballot"}
                </button>
                {onShareText && (
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `🌶️ THE CURRY CONGLOMERATE VERDICT\n*${restaurant.name}* (${restaurant.area})\n⭐ Score: ${
                        stats.overallAverage !== null
                          ? `${stats.overallAverage.toFixed(2)}/10`
                          : "Unrated"
                      } (${stats.ballotsCast}/${stats.totalCouncil} ballots)\n${
                        stats.avgPricePerPerson !== null
                          ? `💷 £${stats.avgPricePerPerson.toFixed(0)} pp`
                          : ""
                      }${
                        stats.noWipesViolations > 0 ? " · ❌ NO WIPES" : ""
                      }${
                        stats.avgZeroBeerPrice !== null
                          ? ` · 🍺 0%: £${stats.avgZeroBeerPrice.toFixed(2)}`
                          : ""
                      }`;
                      onShareText(summary, `${restaurant.name} Verdict`);
                    }}
                    className="py-3.5 px-4 rounded-2xl bg-white/8 border border-white/15 text-[#F5EFE6] text-xs font-bold flex items-center gap-1.5"
                    aria-label="Share verdict"
                  >
                    <Share2 className="w-4 h-4 text-[#F59E0B]" />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onGraduate?.(restaurant)}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#0B0B0E] font-display font-extrabold uppercase tracking-wider text-sm active:scale-[0.98] transition flex items-center justify-center gap-2"
              >
                <Flame className="w-4 h-4" />
                We Ate Here — Summon Council
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
