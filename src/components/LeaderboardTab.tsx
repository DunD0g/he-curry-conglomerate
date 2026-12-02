"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Beer,
  Camera,
  CheckCircle2,
  ChevronRight,
  Flame,
  MapPin,
  MessageSquare,
  Plus,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { RadialScoreRing, WaxSealVerdict } from "./RadialScoreRing";
import { ConclavePlannerCard } from "./ConclavePlannerCard";
import type {
  AppBootstrapPayload,
  ConclavePlan,
  MemberPublic,
  RestaurantWithStats,
} from "@/types";

type RankSort =
  | "overall"
  | "value"
  | "mains"
  | "popadoms"
  | "afterCare"
  | "controversy";

interface LeaderboardTabProps {
  restaurants: RestaurantWithStats[];
  members: MemberPublic[];
  activeMember: MemberPublic | null;
  conclave: ConclavePlan | null;
  onSelectDossier: (r: RestaurantWithStats) => void;
  onCastBallot: (r: RestaurantWithStats) => void;
  onOpenAddVisited: () => void;
  onOpenCompare: () => void;
  onOpenBetLine: (r: RestaurantWithStats) => void;
  onDataUpdated: (data: AppBootstrapPayload, toastMsg?: string) => void;
  onShareText: (text: string, label: string) => void;
}

export function LeaderboardTab({
  restaurants,
  members,
  activeMember,
  conclave,
  onSelectDossier,
  onCastBallot,
  onOpenAddVisited,
  onOpenCompare,
  onOpenBetLine,
  onDataUpdated,
  onShareText,
}: LeaderboardTabProps) {
  const [sortBy, setSortBy] = useState<RankSort>("overall");

  const visited = useMemo(() => {
    const list = restaurants.filter((r) => r.status === "visited");
    return [...list].sort((a, b) => {
      if (sortBy === "value") {
        return (a.stats.pricePerPoint ?? 999) - (b.stats.pricePerPoint ?? 999);
      }
      if (sortBy === "mains") {
        return (
          (b.stats.categoryAverages.mains ?? -1) -
          (a.stats.categoryAverages.mains ?? -1)
        );
      }
      if (sortBy === "popadoms") {
        return (
          (b.stats.categoryAverages.popadoms ?? -1) -
          (a.stats.categoryAverages.popadoms ?? -1)
        );
      }
      if (sortBy === "afterCare") {
        return (
          (b.stats.categoryAverages.afterCare ?? -1) -
          (a.stats.categoryAverages.afterCare ?? -1)
        );
      }
      if (sortBy === "controversy") {
        return b.stats.controversyScore - a.stats.controversyScore;
      }
      return (b.stats.overallAverage ?? -1) - (a.stats.overallAverage ?? -1);
    });
  }, [restaurants, sortBy]);

  const totalCount = restaurants.length;
  const conquestPct =
    totalCount > 0 ? Math.round((visited.length / totalCount) * 100) : 0;

  return (
    <div className="space-y-3.5 pb-28">
      {/* Clean Sheffield Conquest & Rankings Header */}
      <div className="cult-card-crimson rounded-3xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
              Sheffield Conquest · Est. 2026
            </p>
            <h2 className="font-display text-xl font-extrabold text-[#F5EFE6] mt-0.5 leading-tight">
              Official Curry Rankings
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCompare}
              className="px-2.5 py-2 rounded-xl bg-white/8 border border-white/12 text-xs font-bold text-[#FDE68A] flex items-center gap-1 active:scale-95 transition"
              title="Compare curry houses head-to-head"
            >
              <Swords className="w-3.5 h-3.5" />
              Vs
            </button>
            <button
              type="button"
              onClick={onOpenAddVisited}
              className="px-3 py-2 rounded-xl bg-[#0B0B0E]/80 border border-[#F59E0B]/40 text-xs font-bold text-[#F5EFE6] flex items-center gap-1 active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5 text-[#F59E0B]" />
              Log Visit
            </button>
          </div>
        </div>

        {/* Sheffield Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#C7BCAE]">
              <strong className="text-[#F5EFE6] font-mono-num">
                {visited.length} / {totalCount}
              </strong>{" "}
              Sheffield curry houses conquered
            </span>
            <span className="font-mono-num font-bold text-[#F59E0B]">
              {conquestPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/50 overflow-hidden border border-white/8">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(4, conquestPct)}%` }}
              transition={{ duration: 0.75, ease: "easeOut" }}
              className="h-full rounded-full bg-gradient-to-r from-[#D9381E] to-[#F59E0B]"
            />
          </div>
        </div>
      </div>

      {/* Next Curry Night Planner, Venue Poll, Live RSVP & Bet the Line */}
      <ConclavePlannerCard
        conclave={conclave}
        restaurants={restaurants}
        members={members}
        activeMember={activeMember}
        onDataUpdated={onDataUpdated}
        onShareText={onShareText}
        onOpenBetLine={onOpenBetLine}
      />

      {/* Sort Chips */}
      {visited.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: "overall", label: "Overall" },
            { id: "value", label: "Best Value (£/pt)" },
            { id: "mains", label: "Mains" },
            { id: "popadoms", label: "Popadoms" },
            { id: "afterCare", label: "After Care" },
            { id: "controversy", label: "Controversial" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id as RankSort)}
              className={`whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-bold border transition shrink-0 ${
                sortBy === opt.id
                  ? "bg-[#F59E0B] border-[#FDE68A] text-[#0B0B0E]"
                  : "bg-[#14141C] border-white/10 text-[#A99D8C]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Ranked Cards */}
      {visited.length === 0 ? (
        <div className="cult-card rounded-3xl p-8 text-center">
          <Flame className="w-8 h-8 text-[#D9381E] mx-auto mb-2" />
          <p className="font-display text-base font-bold text-[#F5EFE6]">
            The Vault Is Empty
          </p>
          <p className="text-xs text-[#A99D8C] mt-1">
            Graduate a curry house from The Queue or log your first feast.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visited.map((restaurant, idx) => {
            const rank = idx + 1;
            const hasMyBallot = Boolean(
              activeMember &&
                restaurant.ballots.some((b) => b.memberId === activeMember.id)
            );
            const { stats } = restaurant;
            const awaitingMembers = members.filter(
              (m) => !restaurant.ballots.some((b) => b.memberId === m.id)
            );

            return (
              <motion.article
                key={restaurant.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={`rounded-3xl p-4 relative overflow-hidden ${
                  rank === 1 ? "cult-card-crimson" : "cult-card"
                }`}
              >
                <div
                  onClick={() => onSelectDossier(restaurant)}
                  className="flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span
                        className={`font-mono-num text-xs font-extrabold px-2 py-0.5 rounded-lg ${
                          rank === 1
                            ? "bg-[#F59E0B] text-[#0B0B0E]"
                            : "bg-white/10 text-[#F5EFE6]"
                        }`}
                      >
                        #{rank}
                      </span>
                      <WaxSealVerdict score={stats.overallAverage} compact />
                    </div>

                    <h3 className="font-display text-xl font-bold text-[#F5EFE6] leading-tight">
                      {restaurant.name}
                    </h3>
                    <p className="text-xs text-[#A99D8C] flex items-center gap-1 mt-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                      {restaurant.area} · {restaurant.postcode}
                    </p>
                  </div>

                  <RadialScoreRing
                    score={stats.overallAverage}
                    size={68}
                    label="AVG"
                  />
                </div>

                {/* Audit Pill Row */}
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/7 border border-white/10 text-[#F5EFE6] font-semibold flex items-center gap-1">
                    <Users className="w-3 h-3 text-[#F59E0B]" />
                    {stats.ballotsCast}/{stats.totalCouncil} Ballots Cast
                  </span>
                  {stats.avgPricePerPerson !== null && (
                    <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-white/6 text-[#C7BCAE]">
                      £{stats.avgPricePerPerson.toFixed(0)} pp
                    </span>
                  )}
                  {stats.pricePerPoint !== null && (
                    <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-[#F59E0B]/15 text-[#FDE68A]">
                      £{stats.pricePerPoint.toFixed(2)}/pt
                    </span>
                  )}
                  {stats.noWipesViolations > 0 && (
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-600/25 border border-red-500/45 text-red-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> NO WIPES
                    </span>
                  )}
                  {stats.avgZeroBeerPrice !== null && (
                    <span
                      className={`text-[11px] font-mono-num font-bold px-2.5 py-1 rounded-full flex items-center gap-1 ${
                        stats.avgZeroBeerPrice >= 4
                          ? "bg-[#D9381E]/25 border border-[#D9381E]/45 text-[#FCA5A5]"
                          : "bg-white/6 text-[#C7BCAE]"
                      }`}
                    >
                      <Beer className="w-3 h-3" /> 0%: £
                      {stats.avgZeroBeerPrice.toFixed(2)}
                    </span>
                  )}
                  {restaurant.photos.length > 0 && (
                    <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/6 text-[#FDE68A] flex items-center gap-1">
                      <Camera className="w-3 h-3" /> {restaurant.photos.length}
                    </span>
                  )}
                  {restaurant.comments.length > 0 && (
                    <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/6 text-[#C7BCAE] flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" />{" "}
                      {restaurant.comments.length}
                    </span>
                  )}
                </div>

                {/* Group Photo Preview Strip if uploaded */}
                {restaurant.photos[0] && (
                  <button
                    type="button"
                    onClick={() => onSelectDossier(restaurant)}
                    className="mt-3 w-full h-36 rounded-2xl overflow-hidden border border-white/10 relative block"
                  >
                    <img
                      src={restaurant.photos[0].dataUrl}
                      alt={restaurant.photos[0].caption || restaurant.name}
                      className="w-full h-full object-cover"
                    />
                    {restaurant.photos[0].caption && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 py-1.5 text-left">
                        <p className="text-[11px] text-[#F5EFE6] font-semibold truncate">
                          {restaurant.photos[0].caption}
                        </p>
                      </div>
                    )}
                  </button>
                )}

                {awaitingMembers.length > 0 && (
                  <p className="text-[11px] text-[#9E9384] mt-2.5 leading-snug">
                    Awaiting:{" "}
                    <span className="text-[#F5EFE6]">
                      {awaitingMembers.map((m) => m.name).join(", ")}
                    </span>
                  </p>
                )}

                <div className="mt-3.5 pt-3 border-t border-white/8 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCastBallot(restaurant)}
                    className={`flex-1 py-2.5 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition ${
                      hasMyBallot
                        ? "bg-white/8 border border-white/15 text-[#F5EFE6]"
                        : "bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-[#F5EFE6] shadow-[0_6px_18px_rgba(217,56,30,0.38)]"
                    }`}
                  >
                    {hasMyBallot ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        Edit My Ballot
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-[#FDE68A]" />
                        Cast My Ballot
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectDossier(restaurant)}
                    className="py-2.5 px-3.5 rounded-2xl bg-[#0B0B0E]/80 border border-white/10 text-xs font-semibold text-[#C7BCAE] hover:text-[#F5EFE6] flex items-center gap-1"
                  >
                    Dossier
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
