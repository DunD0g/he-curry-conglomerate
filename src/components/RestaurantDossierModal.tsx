"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Beer,
  Calendar,
  Camera,
  CheckCircle2,
  Dices,
  Flame,
  Gavel,
  MapPin,
  MessageSquare,
  Newspaper,
  Scale,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Utensils,
  X,
} from "lucide-react";
import { GINGER_BEER_OPTIONS, SCORE_CATEGORIES } from "@/lib/scoring";
import { getTribunalVerdict } from "@/lib/analytics";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { RadialScoreRing, WaxSealVerdict } from "./RadialScoreRing";
import { CategoryRadarChart } from "./CategoryRadarChart";
import type {
  AppBootstrapPayload,
  MemberPublic,
  PhotoRecord,
  RestaurantWithStats,
} from "@/types";

type DossierTab = "overview" | "photos" | "banter" | "dishes";

const REACTION_EMOJIS = ["🌶️", "💀", "🍺", "🤠", "🔥"];

interface RestaurantDossierModalProps {
  restaurant: RestaurantWithStats | null;
  members: MemberPublic[];
  activeMemberId: string | null;
  onClose: () => void;
  onOpenBallot: (restaurant: RestaurantWithStats) => void;
  onGraduate?: (restaurant: RestaurantWithStats) => void;
  onShareText?: (text: string, label: string) => void;
  onOpenPoster?: (restaurant: RestaurantWithStats) => void;
  onOpenBetLine?: (restaurant: RestaurantWithStats) => void;
  onDataUpdated: (data: AppBootstrapPayload, toastMsg?: string) => void;
}

export function RestaurantDossierModal({
  restaurant,
  members,
  activeMemberId,
  onClose,
  onOpenBallot,
  onGraduate,
  onShareText,
  onOpenPoster,
  onOpenBetLine,
  onDataUpdated,
}: RestaurantDossierModalProps) {
  const [tab, setTab] = useState<DossierTab>("overview");

  // Tribunal flag composer state
  const [flaggingBallotId, setFlaggingBallotId] = useState<string | null>(null);
  const [tribunalReason, setTribunalReason] = useState("");
  const [tribunalBusy, setTribunalBusy] = useState(false);

  // Comment state
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  // Photo upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoKind, setPhotoKind] = useState<"group" | "food" | "evidence">(
    "group"
  );
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoRecord | null>(null);

  // Dish log state
  const [dishName, setDishName] = useState("");
  const [dishVerdict, setDishVerdict] = useState<
    "must_order" | "solid" | "skip"
  >("must_order");
  const [dishNote, setDishNote] = useState("");
  const [savingDish, setSavingDish] = useState(false);

  if (!restaurant) return null;

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const myBallot = restaurant.ballots.find((b) => b.memberId === activeMemberId);
  const { stats } = restaurant;
  const heroGroupPhoto =
    restaurant.photos.find((p) => p.kind === "group") ??
    restaurant.photos[0] ??
    null;

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemberId || !commentText.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/restaurants/${restaurant.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: activeMemberId, text: commentText }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setCommentText("");
        onDataUpdated(json.data);
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleReact = async (commentId: string, emoji: string) => {
    if (!activeMemberId) return;
    const res = await fetch(`/api/restaurants/${restaurant.id}/comments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId, memberId: activeMemberId, emoji }),
    });
    const json = await res.json();
    if (res.ok && json.data) onDataUpdated(json.data);
  };

  const handleDeleteComment = async (commentId: string) => {
    const res = await fetch(
      `/api/restaurants/${restaurant.id}/comments?commentId=${encodeURIComponent(
        commentId
      )}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (res.ok && json.data) onDataUpdated(json.data, "Comment removed.");
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeMemberId) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.78);
      const res = await fetch(`/api/restaurants/${restaurant.id}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: activeMemberId,
          dataUrl,
          caption: photoCaption,
          kind: photoKind,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setPhotoCaption("");
        onDataUpdated(json.data, "Photo added to the Council archives!");
      }
    } catch {
      // handled silently
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    const res = await fetch(
      `/api/restaurants/${restaurant.id}/photos?photoId=${encodeURIComponent(
        photoId
      )}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (res.ok && json.data) {
      setLightboxPhoto(null);
      onDataUpdated(json.data, "Photo removed.");
    }
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemberId || !dishName.trim() || savingDish) return;
    setSavingDish(true);
    try {
      const res = await fetch(`/api/restaurants/${restaurant.id}/dishes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: activeMemberId,
          dishName,
          verdict: dishVerdict,
          note: dishNote,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setDishName("");
        setDishNote("");
        onDataUpdated(json.data, "Dish logged to the menu intel!");
      }
    } finally {
      setSavingDish(false);
    }
  };

  const handleDeleteDish = async (dishId: string) => {
    const res = await fetch(
      `/api/restaurants/${restaurant.id}/dishes?dishId=${encodeURIComponent(
        dishId
      )}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (res.ok && json.data) onDataUpdated(json.data);
  };

  const handleFlagTribunal = async (
    ballotId: string,
    accusedMemberId: string
  ) => {
    if (!activeMemberId || !tribunalReason.trim() || tribunalBusy) return;
    setTribunalBusy(true);
    try {
      const res = await fetch("/api/tribunals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ballotId,
          restaurantId: restaurant.id,
          accusedMemberId,
          flaggedByMemberId: activeMemberId,
          reason: tribunalReason,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setFlaggingBallotId(null);
        setTribunalReason("");
        onDataUpdated(
          json.data,
          `The Curry Tribunal has been summoned against ${
            memberMap.get(accusedMemberId)?.name ?? "ballot"
          }!`
        );
      }
    } finally {
      setTribunalBusy(false);
    }
  };

  const handleTribunalVote = async (
    ballotId: string,
    verdict: "guilty" | "fair"
  ) => {
    if (!activeMemberId || tribunalBusy) return;
    setTribunalBusy(true);
    try {
      const res = await fetch("/api/tribunals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ballotId, memberId: activeMemberId, verdict }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        onDataUpdated(
          json.data,
          verdict === "guilty"
            ? "Jury vote cast: GUILTY (Stitch-Up) 🚨"
            : "Jury vote cast: Fair Play ✅"
        );
      }
    } finally {
      setTribunalBusy(false);
    }
  };

  const tribunalsByBallot = new Map(
    restaurant.tribunals.map((t) => [t.ballotId, t])
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        onClick={onClose}
        className="fixed inset-0 z-[104] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center"
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", stiffness: 330, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#F59E0B]/28 bg-[#111117] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 pt-4 pb-3 border-b border-white/8 bg-gradient-to-b from-[#1B1416] to-[#111117]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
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
                <p className="text-xs text-[#A99D8C] flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                  {restaurant.address}
                </p>
                {restaurant.visitDate && (
                  <p className="text-[11px] text-[#8B8071] flex items-center gap-1 mt-0.5">
                    <Calendar className="w-3 h-3 text-[#F59E0B]" />
                    Visited: {restaurant.visitDate}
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
                    size={58}
                    strokeWidth={4.5}
                    label="AVG"
                  />
                )}
              </div>
            </div>

            {/* 4-Tab Dossier Switcher */}
            <div className="grid grid-cols-4 gap-1 mt-3 p-1 rounded-2xl bg-[#0B0B0E] border border-white/8">
              {[
                { id: "overview", label: "Overview" },
                { id: "photos", label: `Photos (${restaurant.photos.length})` },
                {
                  id: "banter",
                  label: `Banter (${restaurant.comments.length})`,
                },
                { id: "dishes", label: `Dishes (${restaurant.dishes.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as DossierTab)}
                  className={`py-2 rounded-xl text-[11px] font-bold transition ${
                    tab === t.id
                      ? "bg-[#D9381E] text-white"
                      : "text-[#9E9384] hover:text-[#F5EFE6]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* === TAB 1: OVERVIEW === */}
            {tab === "overview" && (
              <>
                {/* Group Photo Hero Banner if available */}
                {heroGroupPhoto && (
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(heroGroupPhoto)}
                    className="w-full relative rounded-2xl overflow-hidden border border-[#F59E0B]/30 aspect-[16/9] block group"
                  >
                    <img
                      src={heroGroupPhoto.dataUrl}
                      alt={heroGroupPhoto.caption || restaurant.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3 text-left">
                      <span className="text-[9px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#F59E0B] text-black font-extrabold">
                        {heroGroupPhoto.kind === "group"
                          ? "Council Group Photo"
                          : heroGroupPhoto.kind === "evidence"
                          ? "Audit Evidence"
                          : "Dish Pic"}
                      </span>
                      {heroGroupPhoto.caption && (
                        <p className="text-xs text-[#F5EFE6] font-semibold mt-1 line-clamp-1">
                          {heroGroupPhoto.caption}
                        </p>
                      )}
                    </div>
                  </button>
                )}

                {/* Quick Audit Pills */}
                <div className="flex flex-wrap gap-1.5">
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

                {/* Sheffield Intel */}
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
                    {/* 8-Axis Spider Radar Chart */}
                    {stats.ballotsCast > 0 && (
                      <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5">
                        <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold text-center mb-1">
                          8-Axis Spice Profile
                        </p>
                        <CategoryRadarChart
                          primary={stats.categoryAverages}
                          size={224}
                        />
                      </div>
                    )}

                    {/* Council Quorum Seats */}
                    <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                          {stats.ballotsCast}/{stats.totalCouncil} Ballots Cast
                        </span>
                        <span className="text-[11px] text-[#8B8071]">
                          {stats.ballotsCast === stats.totalCouncil
                            ? "Full Quorum"
                            : `Awaiting ${stats.totalCouncil - stats.ballotsCast}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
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
                              {m.avatarImage ? (
                                <img
                                  src={m.avatarImage}
                                  alt={m.name}
                                  className="w-6 h-6 rounded-md object-cover mx-auto mb-1 border border-[#F59E0B]/40"
                                />
                              ) : (
                                <div className="text-base leading-none mb-1">
                                  {m.avatarEmoji}
                                </div>
                              )}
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

                    {/* Member Breakdown & Controversy Meter */}
                    {stats.ballotsCast > 0 && (
                      <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-3">
                        <h3 className="text-xs font-display uppercase tracking-widest text-[#F5EFE6] font-bold flex items-center gap-1.5">
                          <Scale className="w-3.5 h-3.5 text-[#F59E0B]" />
                          Breakdown & Controversy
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
                              animate={{
                                width: `${Math.max(8, stats.controversyScore)}%`,
                              }}
                              transition={{ duration: 0.7 }}
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-[#F59E0B] to-[#D9381E]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 8 Category Bars */}
                    {stats.ballotsCast > 0 && (
                      <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-2">
                        <h3 className="text-xs font-display uppercase tracking-widest text-[#F5EFE6] font-bold">
                          Category Averages
                        </h3>
                        {SCORE_CATEGORIES.map((cat) => {
                          const val = stats.categoryAverages[cat.key];
                          const pct = val !== null ? (val / 10) * 100 : 0;
                          return (
                            <div key={cat.key} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#C7BCAE]">
                                  {cat.label}
                                </span>
                                <span className="font-mono-num font-bold text-[#F5EFE6]">
                                  {val !== null ? val.toFixed(1) : "—"}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className="h-full rounded-full bg-gradient-to-r from-[#D9381E] to-[#F59E0B]"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Full Side-by-Side Member × Category Score Matrix */}
                    {restaurant.ballots.length > 0 && (
                      <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-display uppercase tracking-widest text-[#F5EFE6] font-bold">
                            All-Member Score Breakdown
                          </h3>
                          <span className="text-[10px] text-[#8B8071]">
                            Scroll ↔
                          </span>
                        </div>

                        <div className="overflow-x-auto -mx-1 px-1">
                          <table className="w-full text-[11px] border-collapse">
                            <thead>
                              <tr className="border-b border-white/10 text-[#9E9384]">
                                <th className="text-left py-1.5 pr-2 font-semibold sticky left-0 bg-[#16161F]">
                                  Category
                                </th>
                                <th className="text-center py-1.5 px-1.5 font-bold text-[#F59E0B]">
                                  Avg
                                </th>
                                {restaurant.ballots.map((b) => {
                                  const m = memberMap.get(b.memberId);
                                  return (
                                    <th
                                      key={b.id}
                                      className="text-center py-1.5 px-1.5 font-semibold text-[#F5EFE6] whitespace-nowrap"
                                    >
                                      {m?.shortName ?? b.memberId}
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody>
                              {SCORE_CATEGORIES.map((cat) => {
                                const avg = stats.categoryAverages[cat.key];
                                return (
                                  <tr
                                    key={cat.key}
                                    className="border-b border-white/5"
                                  >
                                    <td className="py-1.5 pr-2 text-[#C7BCAE] font-medium whitespace-nowrap sticky left-0 bg-[#16161F]">
                                      {cat.short}
                                    </td>
                                    <td className="py-1.5 px-1.5 text-center font-mono-num font-bold text-[#F59E0B]">
                                      {avg !== null ? avg.toFixed(1) : "—"}
                                    </td>
                                    {restaurant.ballots.map((b) => {
                                      const val = b[cat.key];
                                      const delta =
                                        avg !== null ? val - avg : 0;
                                      const tone =
                                        delta <= -1.25
                                          ? "text-red-300 bg-red-600/20 font-extrabold"
                                          : delta >= 1.25
                                          ? "text-emerald-300 bg-emerald-500/15 font-extrabold"
                                          : "text-[#F5EFE6]";
                                      return (
                                        <td
                                          key={b.id}
                                          className="py-1 px-1 text-center"
                                        >
                                          <span
                                            className={`inline-block min-w-[28px] py-0.5 px-1 rounded-md font-mono-num ${tone}`}
                                          >
                                            {val.toFixed(1)}
                                          </span>
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                              <tr className="bg-white/[0.03] font-bold">
                                <td className="py-2 pr-2 text-[#F5EFE6] sticky left-0 bg-[#1B1B26]">
                                  Total Avg
                                </td>
                                <td className="py-2 px-1.5 text-center font-mono-num text-[#F59E0B]">
                                  {stats.overallAverage !== null
                                    ? stats.overallAverage.toFixed(2)
                                    : "—"}
                                </td>
                                {restaurant.ballots.map((b) => {
                                  const avgScore =
                                    (b.ambience +
                                      b.price +
                                      b.service +
                                      b.starters +
                                      b.mains +
                                      b.popadoms +
                                      b.afterCare +
                                      b.drinks) /
                                    8;
                                  return (
                                    <td
                                      key={b.id}
                                      className="py-2 px-1.5 text-center font-mono-num text-[#FDE68A]"
                                    >
                                      {avgScore.toFixed(2)}
                                    </td>
                                  );
                                })}
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Individual Ballots + Full 8-Category Breakdown + Curry Tribunal */}
                    {restaurant.ballots.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-display uppercase tracking-widest text-[#A99D8C] font-bold px-1">
                          Sealed Ballots & Tribunal
                        </h3>
                        {restaurant.ballots.map((b) => {
                          const m = memberMap.get(b.memberId);
                          const gingerBadge = GINGER_BEER_OPTIONS.find(
                            (o) => o.value === b.gingerBeerStatus
                          )?.badge;
                          const tribunal = tribunalsByBallot.get(b.id);
                          const triStatus = tribunal
                            ? getTribunalVerdict(tribunal)
                            : null;
                          const isAccused = b.memberId === activeMemberId;
                          const myJuryVote =
                            tribunal && activeMemberId
                              ? tribunal.votes[activeMemberId]
                              : undefined;
                          const isFlaggingThis = flaggingBallotId === b.id;

                          return (
                            <div
                              key={b.id}
                              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                                triStatus?.status === "contested"
                                  ? "bg-[#221215] border-red-500/55"
                                  : triStatus?.status === "upheld"
                                  ? "bg-[#131C1A] border-emerald-500/40"
                                  : "bg-[#16161F] border-white/8"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {m?.avatarImage ? (
                                    <img
                                      src={m.avatarImage}
                                      alt={m.name}
                                      className="w-9 h-9 rounded-xl object-cover border border-[#F59E0B]/45"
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
                                <span className="font-mono-num text-base font-extrabold text-[#F5EFE6] bg-[#D9381E]/20 border border-[#D9381E]/40 px-2.5 py-1 rounded-xl shrink-0">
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

                              {/* 8-Category Individual Score Grid */}
                              <div className="grid grid-cols-4 gap-1.5">
                                {SCORE_CATEGORIES.map((cat) => {
                                  const val = b[cat.key];
                                  const avg = stats.categoryAverages[cat.key];
                                  const diff = avg !== null ? val - avg : 0;
                                  return (
                                    <div
                                      key={cat.key}
                                      className={`rounded-xl px-2 py-1.5 text-center border ${
                                        diff <= -1.25
                                          ? "bg-red-950/50 border-red-500/40"
                                          : diff >= 1.25
                                          ? "bg-emerald-950/40 border-emerald-500/35"
                                          : "bg-[#0D0D14] border-white/6"
                                      }`}
                                    >
                                      <span className="block text-[9px] uppercase tracking-wider text-[#9E9384] truncate">
                                        {cat.short}
                                      </span>
                                      <span
                                        className={`font-mono-num text-xs font-extrabold ${
                                          diff <= -1.25
                                            ? "text-red-300"
                                            : diff >= 1.25
                                            ? "text-emerald-300"
                                            : "text-[#F5EFE6]"
                                        }`}
                                      >
                                        {val.toFixed(1)}
                                      </span>
                                    </div>
                                  );
                                })}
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
                                {gingerBadge &&
                                  b.gingerBeerStatus !== "untested" && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200">
                                      {gingerBadge}
                                    </span>
                                  )}
                              </div>

                              {(b.afterCareNote ||
                                b.drinksNote ||
                                b.overallNotes) && (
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

                              {/* === THE CURRY TRIBUNAL PANEL === */}
                              {tribunal && triStatus ? (
                                <div className="rounded-xl bg-black/45 border border-white/10 p-3 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-[10px] font-display font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                        triStatus.status === "contested"
                                          ? "bg-red-600 text-white"
                                          : triStatus.status === "upheld"
                                          ? "bg-emerald-500 text-black"
                                          : "bg-[#F59E0B] text-black"
                                      }`}
                                    >
                                      <Gavel className="w-3 h-3" />
                                      {triStatus.status === "contested"
                                        ? "🚨 CONTESTED BALLOT"
                                        : triStatus.status === "upheld"
                                        ? "✅ VERDICT UPHELD"
                                        : "⚖️ ON TRIAL"}
                                    </span>
                                    <span className="font-mono-num text-[10px] text-[#C7BCAE]">
                                      Guilty {triStatus.guiltyCount} · Fair{" "}
                                      {triStatus.fairCount}
                                    </span>
                                  </div>

                                  <p className="text-xs text-[#F5EFE6] italic">
                                    &ldquo;{tribunal.reason}&rdquo;
                                    <span className="not-italic text-[10px] text-[#9E9384] ml-1.5">
                                      — flagged by{" "}
                                      {memberMap.get(tribunal.flaggedByMemberId)
                                        ?.shortName ?? tribunal.flaggedByMemberId}
                                    </span>
                                  </p>

                                  {!isAccused && activeMemberId ? (
                                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                                      <button
                                        type="button"
                                        disabled={tribunalBusy}
                                        onClick={() =>
                                          void handleTribunalVote(
                                            b.id,
                                            "guilty"
                                          )
                                        }
                                        className={`py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                          myJuryVote === "guilty"
                                            ? "bg-red-600 border-red-400 text-white"
                                            : "bg-white/5 border-white/10 text-red-300"
                                        }`}
                                      >
                                        🚨 Guilty (Stitch-Up)
                                      </button>
                                      <button
                                        type="button"
                                        disabled={tribunalBusy}
                                        onClick={() =>
                                          void handleTribunalVote(b.id, "fair")
                                        }
                                        className={`py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                          myJuryVote === "fair"
                                            ? "bg-emerald-500 border-emerald-300 text-black"
                                            : "bg-white/5 border-white/10 text-emerald-300"
                                        }`}
                                      >
                                        ✅ Fair Play
                                      </button>
                                    </div>
                                  ) : (
                                    <p className="text-[10px] text-[#8B8071]">
                                      The accused cannot vote on their own
                                      Tribunal.
                                    </p>
                                  )}
                                </div>
                              ) : (
                                !isAccused &&
                                activeMemberId && (
                                  <div className="pt-1 border-t border-white/6">
                                    {!isFlaggingThis ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFlaggingBallotId(b.id);
                                          setTribunalReason("");
                                        }}
                                        className="text-[11px] font-semibold text-[#A99D8C] hover:text-[#F59E0B] flex items-center gap-1"
                                      >
                                        <Gavel className="w-3 h-3" />
                                        Flag Dodgy Score for Curry Tribunal
                                      </button>
                                    ) : (
                                      <div className="space-y-2 pt-1">
                                        <div className="flex flex-wrap gap-1">
                                          {[
                                            "Brutal stitch-up!",
                                            "Were we at the same table?!",
                                            "Way too generous",
                                          ].map((preset) => (
                                            <button
                                              key={preset}
                                              type="button"
                                              onClick={() =>
                                                setTribunalReason(preset)
                                              }
                                              className="text-[10px] px-2 py-0.5 rounded-full bg-white/8 text-[#FDE68A]"
                                            >
                                              {preset}
                                            </button>
                                          ))}
                                        </div>
                                        <div className="flex gap-1.5">
                                          <input
                                            type="text"
                                            value={tribunalReason}
                                            onChange={(e) =>
                                              setTribunalReason(e.target.value)
                                            }
                                            placeholder="State your charge..."
                                            className="flex-1 rounded-xl bg-[#0B0B0E] border border-[#F59E0B]/40 px-2.5 py-1.5 text-xs text-[#F5EFE6] outline-none"
                                          />
                                          <button
                                            type="button"
                                            disabled={
                                              !tribunalReason.trim() ||
                                              tribunalBusy
                                            }
                                            onClick={() =>
                                              void handleFlagTribunal(
                                                b.id,
                                                b.memberId
                                              )
                                            }
                                            className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-45"
                                          >
                                            Summon
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setFlaggingBallotId(null)
                                            }
                                            className="px-2 py-1.5 rounded-xl bg-white/8 text-xs text-[#A99D8C]"
                                          >
                                            ✕
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {/* === TAB 2: GROUP PHOTOS & EVIDENCE === */}
            {tab === "photos" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#16161F] border border-[#F59E0B]/25 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F5EFE6] flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#F59E0B]" />
                      Upload Group Photo or Dish Pic
                    </span>
                    <div className="flex gap-1">
                      {(
                        [
                          { id: "group", label: "Group" },
                          { id: "food", label: "Food" },
                          { id: "evidence", label: "Receipt" },
                        ] as const
                      ).map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setPhotoKind(k.id)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                            photoKind === k.id
                              ? "bg-[#F59E0B] text-[#0B0B0E]"
                              : "bg-white/6 text-[#A99D8C]"
                          }`}
                        >
                          {k.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Caption (e.g. 'The 5 lads post-popadom')"
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/12 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                  />

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoFile(e)}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={uploadingPhoto || !activeMemberId}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#0B0B0E] text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4" />
                    {uploadingPhoto
                      ? "Compressing & Uploading..."
                      : "Choose from iPhone Camera / Library"}
                  </button>
                </div>

                {restaurant.photos.length === 0 ? (
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 p-8 text-center">
                    <Camera className="w-7 h-7 text-[#7D7366] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#F5EFE6]">
                      No Group Photos Yet
                    </p>
                    <p className="text-xs text-[#9E9384] mt-1">
                      Snap a group selfie at the table or upload receipt
                      evidence of a £4.50 0% pint.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {restaurant.photos.map((photo) => {
                      const uploader = memberMap.get(photo.memberId);
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setLightboxPhoto(photo)}
                          className="rounded-2xl overflow-hidden border border-white/12 bg-[#16161F] text-left group"
                        >
                          <div className="aspect-square relative overflow-hidden">
                            <img
                              src={photo.dataUrl}
                              alt={photo.caption || "Council photo"}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-2 left-2 text-[9px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-black/75 text-[#FDE68A]">
                              {photo.kind}
                            </span>
                          </div>
                          <div className="p-2">
                            <p className="text-[11px] font-semibold text-[#F5EFE6] truncate">
                              {photo.caption || `${uploader?.shortName}'s photo`}
                            </p>
                            <p className="text-[10px] text-[#8B8071]">
                              by {uploader?.name ?? photo.memberId}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* === TAB 3: COUNCIL BANTER / COMMENTS === */}
            {tab === "banter" && (
              <div className="space-y-3.5">
                <form
                  onSubmit={handlePostComment}
                  className="rounded-2xl bg-[#16161F] border border-white/10 p-3 flex gap-2 items-end"
                >
                  <textarea
                    rows={2}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={`Drop a hot take on ${restaurant.name}...`}
                    className="flex-1 rounded-xl bg-[#0B0B0E] border border-white/12 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B] resize-none"
                  />
                  <button
                    type="submit"
                    disabled={postingComment || !commentText.trim()}
                    className="p-3 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-white disabled:opacity-45 shrink-0"
                    aria-label="Send comment"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                {restaurant.comments.length === 0 ? (
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 p-8 text-center">
                    <MessageSquare className="w-7 h-7 text-[#7D7366] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#F5EFE6]">
                      No Banter Yet
                    </p>
                    <p className="text-xs text-[#9E9384] mt-1">
                      Start the debate — hype this place up or roast a teammate&apos;s
                      score.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {restaurant.comments.map((cmt) => {
                      const author = memberMap.get(cmt.memberId);
                      const isMine = cmt.memberId === activeMemberId;
                      return (
                        <div
                          key={cmt.id}
                          className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {author?.avatarImage ? (
                                <img
                                  src={author.avatarImage}
                                  alt={author.name}
                                  className="w-7 h-7 rounded-lg object-cover border border-[#F59E0B]/40"
                                />
                              ) : (
                                <span className="text-base">
                                  {author?.avatarEmoji ?? "🌶️"}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#F5EFE6] leading-tight">
                                  {author?.name ?? cmt.memberId}
                                </p>
                                <p className="text-[10px] text-[#F59E0B] truncate">
                                  {author?.nickname}
                                </p>
                              </div>
                            </div>
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteComment(cmt.id)}
                                className="p-1 text-[#7D7366] hover:text-red-400"
                                aria-label="Delete comment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-[#EFE7DA] leading-relaxed">
                            {cmt.body}
                          </p>

                          {/* Emoji Reaction Bar */}
                          <div className="flex flex-wrap items-center gap-1 pt-1">
                            {REACTION_EMOJIS.map((emoji) => {
                              const reactors = cmt.reactions[emoji] ?? [];
                              const iReacted = Boolean(
                                activeMemberId &&
                                  reactors.includes(activeMemberId)
                              );
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() =>
                                    void handleReact(cmt.id, emoji)
                                  }
                                  className={`px-2 py-0.5 rounded-full text-[11px] border transition flex items-center gap-1 ${
                                    iReacted
                                      ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#FDE68A]"
                                      : reactors.length > 0
                                      ? "bg-white/8 border-white/15 text-[#F5EFE6]"
                                      : "bg-transparent border-white/6 text-[#7D7366] hover:border-white/20"
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  {reactors.length > 0 && (
                                    <span className="font-mono-num text-[10px] font-bold">
                                      {reactors.length}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* === TAB 4: DISH & ORDER LOG === */}
            {tab === "dishes" && (
              <div className="space-y-3.5">
                <form
                  onSubmit={handleAddDish}
                  className="rounded-2xl bg-[#16161F] border border-white/10 p-3.5 space-y-2.5"
                >
                  <p className="text-xs font-bold text-[#F5EFE6]">
                    Log a Dish You Ordered
                  </p>
                  <input
                    type="text"
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="e.g. Railway Lamb Curry, Garlic Chilli Chicken..."
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/12 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "must_order", label: "Must Order 🔥" },
                        { id: "solid", label: "Solid 👍" },
                        { id: "skip", label: "Skip ❌" },
                      ] as const
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setDishVerdict(v.id)}
                        className={`py-2 rounded-xl text-[11px] font-bold border ${
                          dishVerdict === v.id
                            ? v.id === "must_order"
                              ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#FDE68A]"
                              : v.id === "solid"
                              ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                              : "bg-red-600/25 border-red-500 text-red-300"
                            : "bg-[#0B0B0E] border-white/10 text-[#9E9384]"
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={dishNote}
                    onChange={(e) => setDishNote(e.target.value)}
                    placeholder="Quick note (optional)"
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/12 px-3 py-2 text-xs text-[#F5EFE6] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingDish || !dishName.trim()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white disabled:opacity-45"
                  >
                    {savingDish ? "Saving..." : "Add to Dish Log"}
                  </button>
                </form>

                {restaurant.dishes.length === 0 ? (
                  <div className="rounded-2xl bg-[#16161F] border border-white/8 p-8 text-center">
                    <Utensils className="w-7 h-7 text-[#7D7366] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#F5EFE6]">
                      No Dishes Logged Yet
                    </p>
                    <p className="text-xs text-[#9E9384] mt-1">
                      Track what slapped and what to dodge on your next visit.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {restaurant.dishes.map((dish) => {
                      const logger = memberMap.get(dish.memberId);
                      return (
                        <div
                          key={dish.id}
                          className="rounded-2xl bg-[#16161F] border border-white/8 p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#F5EFE6]">
                                {dish.dishName}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  dish.verdict === "must_order"
                                    ? "bg-[#F59E0B]/20 text-[#FDE68A]"
                                    : dish.verdict === "solid"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-red-600/25 text-red-300"
                                }`}
                              >
                                {dish.verdict === "must_order"
                                  ? "Must Order 🔥"
                                  : dish.verdict === "solid"
                                  ? "Solid 👍"
                                  : "Skip ❌"}
                              </span>
                            </div>
                            {dish.note && (
                              <p className="text-xs text-[#C7BCAE] mt-1">
                                {dish.note}
                              </p>
                            )}
                            <p className="text-[10px] text-[#8B8071] mt-1">
                              Logged by {logger?.name ?? dish.memberId}
                            </p>
                          </div>
                          {dish.memberId === activeMemberId && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteDish(dish.id)}
                              className="p-1 text-[#7D7366] hover:text-red-400"
                              aria-label="Delete dish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sticky Action Footer */}
          <div className="p-4 pb-safe border-t border-white/10 bg-[#14141C] flex items-center gap-2">
            {restaurant.status === "visited" ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenBallot(restaurant)}
                  className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-[#F5EFE6] font-display font-bold uppercase tracking-wider text-xs sm:text-sm shadow-[0_8px_24px_rgba(217,56,30,0.4)] active:scale-[0.98] transition flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4 text-[#FDE68A]" />
                  {myBallot ? "Edit Ballot" : "Cast Ballot"}
                </button>
                {onOpenPoster && (
                  <button
                    type="button"
                    onClick={() => onOpenPoster(restaurant)}
                    className="py-3.5 px-3.5 rounded-2xl bg-[#F59E0B]/18 border border-[#F59E0B]/50 text-[#FDE68A] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
                    title="Generate Verdict Poster PNG"
                  >
                    <Newspaper className="w-4 h-4" />
                    Poster
                  </button>
                )}
                {onShareText && (
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `🌶️ THE CURRY CONGLOMERATE VERDICT\n*${
                        restaurant.name
                      }* (${restaurant.area})\n⭐ Score: ${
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
                    className="py-3.5 px-3.5 rounded-2xl bg-white/8 border border-white/15 text-[#F5EFE6] text-xs font-bold flex items-center gap-1"
                    aria-label="Share text verdict"
                  >
                    <Share2 className="w-4 h-4 text-[#F59E0B]" />
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onGraduate?.(restaurant)}
                  className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#0B0B0E] font-display font-extrabold uppercase tracking-wider text-xs sm:text-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5"
                >
                  <Flame className="w-4 h-4" />
                  We Ate Here
                </button>
                {onOpenBetLine && (
                  <button
                    type="button"
                    onClick={() => onOpenBetLine(restaurant)}
                    className="py-3.5 px-4 rounded-2xl bg-[#1A1A28] border border-[#F59E0B]/45 text-[#FDE68A] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <Dices className="w-4 h-4 text-[#F59E0B]" />
                    Bet Line ({restaurant.predictions.length})
                  </button>
                )}
              </>
            )}
          </div>
        </motion.div>

        {/* Fullscreen Photo Lightbox */}
        <AnimatePresence>
          {lightboxPhoto && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxPhoto(null)}
              className="fixed inset-0 z-[140] bg-black/95 flex flex-col items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md space-y-3"
              >
                <img
                  src={lightboxPhoto.dataUrl}
                  alt={lightboxPhoto.caption || "Photo"}
                  className="w-full max-h-[72dvh] object-contain rounded-2xl border border-white/15"
                />
                <div className="flex items-center justify-between gap-3 px-1">
                  <div>
                    <p className="text-sm font-bold text-[#F5EFE6]">
                      {lightboxPhoto.caption || "Council Archive Photo"}
                    </p>
                    <p className="text-xs text-[#A99D8C]">
                      Uploaded by{" "}
                      {memberMap.get(lightboxPhoto.memberId)?.name ??
                        lightboxPhoto.memberId}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {lightboxPhoto.memberId === activeMemberId && (
                      <button
                        type="button"
                        onClick={() => void handleDeletePhoto(lightboxPhoto.id)}
                        className="p-2.5 rounded-xl bg-red-600/25 border border-red-500/40 text-red-300"
                        aria-label="Delete photo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxPhoto(null)}
                      className="px-4 py-2.5 rounded-xl bg-white/12 text-xs font-bold text-white"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
