"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  Beer,
  BookOpen,
  Coins,
  Crown,
  Flame,
  Medal,
  Shield,
  Swords,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  calculateBallotAverage,
  roundToTwo,
  SCORE_CATEGORIES,
} from "@/lib/scoring";
import type { MemberPublic, RestaurantWithStats } from "@/types";

interface StatsTabProps {
  restaurants: RestaurantWithStats[];
  members: MemberPublic[];
  onOpenRoster: () => void;
  onOpenLoreEditor: () => void;
  onOpenCompare: () => void;
  onSelectDossier: (r: RestaurantWithStats) => void;
}

export function StatsTab({
  restaurants,
  members,
  onOpenRoster,
  onOpenLoreEditor,
  onOpenCompare,
  onSelectDossier,
}: StatsTabProps) {
  const [inspectMember, setInspectMember] = useState<MemberPublic | null>(null);
  const visited = useMemo(
    () =>
      restaurants.filter(
        (r) => r.status === "visited" && r.stats.ballotsCast > 0
      ),
    [restaurants]
  );

  const restMap = useMemo(
    () => new Map(restaurants.map((r) => [r.id, r])),
    [restaurants]
  );

  const champions = useMemo(() => {
    const overallBest = [...visited].sort(
      (a, b) => (b.stats.overallAverage ?? 0) - (a.stats.overallAverage ?? 0)
    )[0];

    const bestPopadoms = [...visited].sort(
      (a, b) =>
        (b.stats.categoryAverages.popadoms ?? 0) -
        (a.stats.categoryAverages.popadoms ?? 0)
    )[0];

    const bestValue = [...visited]
      .filter((r) => r.stats.pricePerPoint !== null)
      .sort(
        (a, b) =>
          (a.stats.pricePerPoint ?? 999) - (b.stats.pricePerPoint ?? 999)
      )[0];

    const worstZeroBeer = [...visited]
      .filter((r) => r.stats.avgZeroBeerPrice !== null)
      .sort(
        (a, b) =>
          (b.stats.avgZeroBeerPrice ?? 0) - (a.stats.avgZeroBeerPrice ?? 0)
      )[0];

    const noWipesShame = visited.filter((r) => r.stats.noWipesViolations > 0);

    return {
      overallBest,
      bestPopadoms,
      bestValue,
      worstZeroBeer,
      noWipesShame,
    };
  }, [visited]);

  const memberAnalytics = useMemo(() => {
    const allBallots = restaurants.flatMap((r) => r.ballots);
    return members.map((member) => {
      const mine = allBallots.filter((b) => b.memberId === member.id);
      const nominations = restaurants.filter(
        (r) => r.nominatedById === member.id
      ).length;
      const boostedRest = member.boostedRestaurantId
        ? restMap.get(member.boostedRestaurantId) ?? null
        : null;

      if (mine.length === 0) {
        return {
          member,
          ballotsCast: 0,
          avgGiven: null as number | null,
          strictestCategory: "Awaiting First Ballot",
          nominations,
          boostedRest,
        };
      }

      const avgGiven = roundToTwo(
        mine.reduce((sum, b) => sum + calculateBallotAverage(b), 0) /
          mine.length
      );

      let strictestLabel = "—";
      let strictestScore = 11;
      for (const cat of SCORE_CATEGORIES) {
        const catAvg =
          mine.reduce((sum, b) => sum + b[cat.key], 0) / mine.length;
        if (catAvg < strictestScore) {
          strictestScore = catAvg;
          strictestLabel = `${cat.label} (${catAvg.toFixed(1)})`;
        }
      }

      return {
        member,
        ballotsCast: mine.length,
        avgGiven,
        strictestCategory: strictestLabel,
        nominations,
        boostedRest,
      };
    });
  }, [members, restaurants, restMap]);

  const achievements = useMemo(() => {
    const allBallots = restaurants.flatMap((r) => r.ballots);
    const allPhotos = restaurants.flatMap((r) => r.photos);
    const allComments = restaurants.flatMap((r) => r.comments);
    const allDishes = restaurants.flatMap((r) => r.dishes);
    const anyBoost = members.some((m) => Boolean(m.boostedRestaurantId));
    const fullQuorum = restaurants.some(
      (r) => r.status === "visited" && r.stats.ballotsCast >= members.length
    );

    return [
      {
        title: "Inaugural Feast",
        desc: "Log Sheffield's first curry house",
        icon: "🍛",
        unlocked: visited.length >= 1,
      },
      {
        title: "Wipe Inspector",
        desc: "Catch a NO WIPES offender",
        icon: "🧻",
        unlocked: allBallots.some((b) => b.hotWipesProvided === false),
      },
      {
        title: "0% Whistleblower",
        desc: "Report a £4+ 0% beer crime",
        icon: "🍺",
        unlocked: allBallots.some((b) => (b.zeroBeerPrice ?? 0) >= 4),
      },
      {
        title: "Boost Tactician",
        desc: "Deploy a +3 Boost Bar™",
        icon: "⚡",
        unlocked: anyBoost,
      },
      {
        title: "Photo Chronicler",
        desc: "Upload a group or dish photo",
        icon: "📸",
        unlocked: allPhotos.length > 0,
      },
      {
        title: `Full ${members.length}/${members.length} Quorum`,
        desc: `All ${members.length} seats rate the same spot`,
        icon: "👑",
        unlocked: fullQuorum,
      },
      {
        title: "Banter Merchant",
        desc: "Post a comment in a dossier",
        icon: "💬",
        unlocked: allComments.length > 0,
      },
      {
        title: "Menu Scout",
        desc: "Log a Must Order dish",
        icon: "🔥",
        unlocked: allDishes.some((d) => d.verdict === "must_order"),
      },
    ];
  }, [restaurants, members, visited.length]);

  return (
    <div className="space-y-4 pb-28">
      {/* Council Controls: Roster, Sacred Texts & Comparator */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onOpenRoster}
          className="cult-card rounded-2xl p-3 text-left active:scale-[0.98] transition"
        >
          <Users className="w-4 h-4 text-[#F59E0B] mb-1.5" />
          <p className="font-display text-xs font-bold text-[#F5EFE6]">
            Roster
          </p>
          <p className="text-[10px] text-[#A99D8C] mt-0.5 leading-tight">
            Titles & PINs
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenLoreEditor}
          className="cult-card rounded-2xl p-3 text-left active:scale-[0.98] transition"
        >
          <BookOpen className="w-4 h-4 text-[#D9381E] mb-1.5" />
          <p className="font-display text-xs font-bold text-[#F5EFE6]">
            Sacred Texts
          </p>
          <p className="text-[10px] text-[#A99D8C] mt-0.5 leading-tight">
            In-joke editor
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenCompare}
          className="cult-card rounded-2xl p-3 text-left active:scale-[0.98] transition"
        >
          <Swords className="w-4 h-4 text-sky-400 mb-1.5" />
          <p className="font-display text-xs font-bold text-[#F5EFE6]">
            Head-to-Head
          </p>
          <p className="text-[10px] text-[#A99D8C] mt-0.5 leading-tight">
            Compare 2 spots
          </p>
        </button>
      </div>

      {/* Hall of Fame Champions */}
      <div className="cult-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#F59E0B]" />
          <div>
            <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
              Sheffield Hall of Fame
            </p>
            <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
              Category Champions & Audits
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!champions.overallBest}
            onClick={() =>
              champions.overallBest && onSelectDossier(champions.overallBest)
            }
            className="rounded-2xl bg-[#1A1513] border border-[#F59E0B]/30 p-3 text-left"
          >
            <span className="text-[10px] uppercase tracking-wider text-[#F59E0B] font-bold flex items-center gap-1">
              <Crown className="w-3 h-3" /> #1 Overall
            </span>
            <p className="font-display font-bold text-sm text-[#F5EFE6] mt-1 truncate">
              {champions.overallBest?.name ?? "—"}
            </p>
            <p className="font-mono-num text-xs text-[#FDE68A] font-bold">
              {champions.overallBest?.stats.overallAverage?.toFixed(2) ?? "—"}{" "}
              / 10
            </p>
          </button>

          <button
            type="button"
            disabled={!champions.bestPopadoms}
            onClick={() =>
              champions.bestPopadoms && onSelectDossier(champions.bestPopadoms)
            }
            className="rounded-2xl bg-[#171720] border border-white/10 p-3 text-left"
          >
            <span className="text-[10px] uppercase tracking-wider text-amber-300 font-bold flex items-center gap-1">
              <Flame className="w-3 h-3" /> Best Popadoms
            </span>
            <p className="font-display font-bold text-sm text-[#F5EFE6] mt-1 truncate">
              {champions.bestPopadoms?.name ?? "—"}
            </p>
            <p className="font-mono-num text-xs text-[#C7BCAE]">
              {champions.bestPopadoms?.stats.categoryAverages.popadoms?.toFixed(
                1
              ) ?? "—"}{" "}
              / 10
            </p>
          </button>

          <button
            type="button"
            disabled={!champions.bestValue}
            onClick={() =>
              champions.bestValue && onSelectDossier(champions.bestValue)
            }
            className="rounded-2xl bg-[#171720] border border-white/10 p-3 text-left"
          >
            <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1">
              <Coins className="w-3 h-3" /> Best Value
            </span>
            <p className="font-display font-bold text-sm text-[#F5EFE6] mt-1 truncate">
              {champions.bestValue?.name ?? "—"}
            </p>
            <p className="font-mono-num text-xs text-emerald-300">
              {champions.bestValue?.stats.pricePerPoint !== null &&
              champions.bestValue?.stats.pricePerPoint !== undefined
                ? `£${champions.bestValue.stats.pricePerPoint.toFixed(2)} / pt`
                : "—"}
            </p>
          </button>

          <button
            type="button"
            disabled={!champions.worstZeroBeer}
            onClick={() =>
              champions.worstZeroBeer &&
              onSelectDossier(champions.worstZeroBeer)
            }
            className="rounded-2xl bg-[#221315] border border-[#D9381E]/40 p-3 text-left"
          >
            <span className="text-[10px] uppercase tracking-wider text-red-400 font-bold flex items-center gap-1">
              <Beer className="w-3 h-3" /> Worst 0% Rip-Off
            </span>
            <p className="font-display font-bold text-sm text-[#F5EFE6] mt-1 truncate">
              {champions.worstZeroBeer?.name ?? "—"}
            </p>
            <p className="font-mono-num text-xs text-red-300 font-bold">
              {champions.worstZeroBeer?.stats.avgZeroBeerPrice !== null &&
              champions.worstZeroBeer?.stats.avgZeroBeerPrice !== undefined
                ? `£${champions.worstZeroBeer.stats.avgZeroBeerPrice.toFixed(2)} / 0%`
                : "—"}
            </p>
          </button>
        </div>
      </div>

      {/* No-Wipes Hall of Shame */}
      <div className="rounded-3xl border border-red-500/40 bg-gradient-to-br from-[#231012] to-[#141218] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-red-300 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            No-Wipes Hall of Shame
          </h3>
          <span className="font-mono-num text-xs font-bold text-red-300">
            {champions.noWipesShame.length} offender
            {champions.noWipesShame.length === 1 ? "" : "s"}
          </span>
        </div>

        {champions.noWipesShame.length === 0 ? (
          <p className="text-xs text-[#A99D8C]">
            Every visited spot has respected hot-wipe protocol so far.
          </p>
        ) : (
          <div className="space-y-2">
            {champions.noWipesShame.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectDossier(r)}
                className="w-full rounded-2xl bg-black/35 border border-red-500/30 px-3.5 py-2.5 flex items-center justify-between text-left"
              >
                <div>
                  <p className="text-sm font-bold text-[#F5EFE6]">{r.name}</p>
                  <p className="text-[11px] text-red-300/90">
                    NO WIPES DETECTED — Severe After Care Penalty
                  </p>
                </div>
                <span className="font-mono-num text-xs font-bold px-2 py-1 rounded-lg bg-red-600/30 text-red-200">
                  {r.stats.categoryAverages.afterCare?.toFixed(1)}/10
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Council Achievements / Milestones */}
      <div className="cult-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Medal className="w-5 h-5 text-[#F59E0B]" />
            <div>
              <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                Syndicate Milestones
              </p>
              <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
                Council Achievements
              </h2>
            </div>
          </div>
          <span className="font-mono-num text-xs font-bold text-[#F59E0B]">
            {achievements.filter((a) => a.unlocked).length}/
            {achievements.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {achievements.map((ach) => (
            <div
              key={ach.title}
              className={`rounded-2xl border p-2.5 flex items-start gap-2.5 ${
                ach.unlocked
                  ? "bg-[#1A1614] border-[#F59E0B]/40"
                  : "bg-[#111117] border-white/6 opacity-45"
              }`}
            >
              <span className="text-lg leading-none mt-0.5">{ach.icon}</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F5EFE6] truncate">
                  {ach.title}
                </p>
                <p className="text-[10px] text-[#A99D8C] leading-snug mt-0.5">
                  {ach.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Individual Council Member Dossiers (including live Boost Bar™ allocation!) */}
      <div className="cult-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#F59E0B]" />
          <div>
            <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
              The {members.length} Council Seats
            </p>
            <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
              Member Profiles & Boost Bars™
            </h2>
          </div>
        </div>

        <div className="space-y-2.5">
          {memberAnalytics.map(
            ({
              member,
              ballotsCast,
              avgGiven,
              strictestCategory,
              nominations,
              boostedRest,
            }) => (
              <div
                key={member.id}
                className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 flex items-start gap-3"
              >
                {member.avatarImage ? (
                  <button
                    type="button"
                    onClick={() => setInspectMember(member)}
                    className="shrink-0 group relative"
                    title={`View ${member.name}'s full portrait`}
                  >
                    <img
                      src={member.avatarImage}
                      alt={member.name}
                      className="w-14 h-14 rounded-2xl object-cover border-2 border-[#F59E0B]/55 shadow-lg group-active:scale-95 transition"
                    />
                  </button>
                ) : (
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl border border-white/10 shrink-0"
                    style={{ backgroundColor: `${member.accentColor}22` }}
                  >
                    {member.avatarEmoji}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#F5EFE6] truncate">
                      {member.name}
                    </p>
                    <span className="font-mono-num text-sm font-extrabold text-[#F59E0B]">
                      {avgGiven !== null ? `${avgGiven.toFixed(2)} avg` : "—"}
                    </span>
                  </div>
                  <p className="text-xs text-[#F59E0B] truncate">
                    {member.nickname}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[11px] text-[#9E9384]">
                    <span>Ballots: {ballotsCast}</span>
                    <span>Noms: {nominations}</span>
                    <span className="truncate">
                      Strictest: {strictestCategory}
                    </span>
                  </div>

                  {/* Live Boost Bar™ Allocation */}
                  <div className="mt-2 pt-2 border-t border-white/6 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-sky-300 font-semibold flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#F59E0B]" />
                      Boost Bar™:
                    </span>
                    {boostedRest ? (
                      <button
                        type="button"
                        onClick={() => onSelectDossier(boostedRest)}
                        className="font-bold text-sky-200 underline decoration-sky-400/50 truncate"
                      >
                        {boostedRest.name} (+3)
                      </button>
                    ) : (
                      <span className="text-[#7D7366]">Unused in Queue</span>
                    )}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Tap-to-Zoom Council Portrait Modal */}
      <AnimatePresence>
        {inspectMember && inspectMember.avatarImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setInspectMember(null)}
            className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.88, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-[#F59E0B]/40 bg-[#121218] p-5 text-center shadow-2xl space-y-3"
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectMember(null)}
                  className="p-1.5 rounded-xl bg-white/8 text-[#A99D8C]"
                  aria-label="Close portrait"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={inspectMember.avatarImage}
                alt={inspectMember.name}
                className="w-64 h-64 mx-auto rounded-3xl object-cover border-2 border-[#F59E0B]/60 shadow-[0_0_40px_rgba(217,56,30,0.4)]"
              />
              <div>
                <p className="text-[10px] font-display uppercase tracking-[0.24em] text-[#F59E0B] font-bold">
                  Official Council Seat
                </p>
                <h3 className="font-display text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                  {inspectMember.name}
                </h3>
                <p className="text-sm text-[#FDE68A] font-semibold mt-0.5">
                  {inspectMember.nickname}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
