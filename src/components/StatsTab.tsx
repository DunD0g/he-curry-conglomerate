"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  Beer,
  BookOpen,
  Coins,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Users,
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
  boostCount: number;
  onTriggerBoostBar: () => void;
  onTriggerWoody: () => void;
  onOpenRoster: () => void;
  onOpenLoreEditor: () => void;
  onSelectDossier: (r: RestaurantWithStats) => void;
}

export function StatsTab({
  restaurants,
  members,
  boostCount,
  onTriggerBoostBar,
  onTriggerWoody,
  onOpenRoster,
  onOpenLoreEditor,
  onSelectDossier,
}: StatsTabProps) {
  const visited = useMemo(
    () =>
      restaurants.filter(
        (r) => r.status === "visited" && r.stats.ballotsCast > 0
      ),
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

      if (mine.length === 0) {
        return {
          member,
          ballotsCast: 0,
          avgGiven: null as number | null,
          strictestCategory: "Awaiting First Ballot",
          nominations,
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
      };
    });
  }, [members, restaurants]);

  return (
    <div className="space-y-4 pb-28">
      {/* Settings & Lore Quick Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenRoster}
          className="cult-card rounded-2xl p-3.5 text-left active:scale-[0.98] transition"
        >
          <Users className="w-5 h-5 text-[#F59E0B] mb-1.5" />
          <p className="font-display text-sm font-bold text-[#F5EFE6]">
            Council Roster
          </p>
          <p className="text-[11px] text-[#A99D8C] mt-0.5">
            Edit nicknames & 4-digit PINs
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenLoreEditor}
          className="cult-card rounded-2xl p-3.5 text-left active:scale-[0.98] transition"
        >
          <BookOpen className="w-5 h-5 text-[#D9381E] mb-1.5" />
          <p className="font-display text-sm font-bold text-[#F5EFE6]">
            Sacred Texts
          </p>
          <p className="text-[11px] text-[#A99D8C] mt-0.5">
            Add & toggle in-jokes & toasts
          </p>
        </button>
      </div>

      {/* Secret Syndicate Relics: Boost Bar™ & Sheriff Woody Liam */}
      <div className="grid grid-cols-2 gap-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onTriggerBoostBar}
          className="rounded-3xl border border-sky-400/40 bg-gradient-to-br from-[#0F1E3A] via-[#131624] to-[#121218] p-3.5 text-left relative overflow-hidden shadow-[0_10px_28px_rgba(37,99,235,0.22)]"
        >
          <div className="flex items-center justify-between mb-2">
            <img
              src="/images/boost-bar.jpg"
              alt="Boost Bar™"
              className="w-12 h-12 rounded-2xl object-cover border border-sky-400/50"
            />
            <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/35">
              x{boostCount}
            </span>
          </div>
          <p className="font-display text-xs font-extrabold text-sky-200 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
            BOOST BAR™
          </p>
          <p className="text-[10px] text-sky-200/75 mt-0.5 leading-snug">
            Deploy emergency glucose drop animation
          </p>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onTriggerWoody}
          className="rounded-3xl border border-[#F59E0B]/40 bg-gradient-to-br from-[#2A1710] via-[#191418] to-[#121218] p-3.5 text-left relative overflow-hidden shadow-[0_10px_28px_rgba(217,56,30,0.22)]"
        >
          <div className="flex items-center justify-between mb-2">
            <img
              src="/images/woody-liam-curry.jpg"
              alt="Sheriff Woody Liam"
              className="w-12 h-12 rounded-2xl object-cover border border-[#F59E0B]/55"
            />
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#FDE68A]">
              LIVE
            </span>
          </div>
          <p className="font-display text-xs font-extrabold text-[#FDE68A] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#D9381E]" />
            Sheriff Woody
          </p>
          <p className="text-[10px] text-[#C7BCAE] mt-0.5 leading-snug">
            Summon Liam&apos;s curry feast animation
          </p>
        </motion.button>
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
          {/* Supreme Leader */}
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

          {/* Best Popadoms */}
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

          {/* Best Value (£/point) */}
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

          {/* Worst 0% Beer Rip-Off */}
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
            {champions.noWipesShame.length} offenders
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

      {/* Individual Council Member Dossiers */}
      <div className="cult-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#F59E0B]" />
          <div>
            <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
              The 5 Council Seats
            </p>
            <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
              Member Scoring Profiles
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
            }) => (
              <div
                key={member.id}
                className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 flex items-center gap-3"
              >
                {member.isWoody ? (
                  <img
                    src="/images/woody-liam-curry.jpg"
                    alt={member.name}
                    className="w-12 h-12 rounded-2xl object-cover border border-[#F59E0B]/50 shrink-0"
                  />
                ) : (
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border border-white/10 shrink-0"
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
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
