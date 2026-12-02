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
  Search,
  Share2,
  Sparkles,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import type {
  AppBootstrapPayload,
  MemberPublic,
  RestaurantWithStats,
} from "@/types";

export const SHEFFIELD_AREAS = [
  { name: "Hillsborough & S6", postcode: "S6 2BY", lat: 53.403156, lng: -1.500062 },
  { name: "Ecclesall Road", postcode: "S11 8PG", lat: 53.369964, lng: -1.492363 },
  { name: "Broomhill & Crookes", postcode: "S10 2GW", lat: 53.379976, lng: -1.481571 },
  { name: "City & Kelham", postcode: "S3 8UH", lat: 53.387667, lng: -1.474622 },
  { name: "London & Abbeydale", postcode: "S2 4LA", lat: 53.372332, lng: -1.476538 },
  { name: "Dore & Totley", postcode: "S17 3LB", lat: 53.329889, lng: -1.515452 },
  { name: "Woodseats & South", postcode: "S8 0SH", lat: 53.339926, lng: -1.480299 },
  { name: "East & North Sheffield", postcode: "S9 3RP", lat: 53.394104, lng: -1.431669 },
];

interface QueueTabProps {
  restaurants: RestaurantWithStats[];
  members: MemberPublic[];
  activeMember: MemberPublic | null;
  onDataUpdated: (data: AppBootstrapPayload, toastMsg?: string) => void;
  onBoostTriggered: (
    data: AppBootstrapPayload,
    restaurant: RestaurantWithStats,
    boosted: boolean
  ) => void;
  onSelectDossier: (r: RestaurantWithStats) => void;
  onGraduateAndBallot: (r: RestaurantWithStats) => void;
  onOpenAddModal: () => void;
  onShareText: (text: string, label: string) => void;
}

const WHEEL_COLORS = [
  "#D9381E",
  "#B45309",
  "#991B1B",
  "#D97706",
  "#7F1D1D",
  "#C2410C",
  "#A16207",
  "#1D4ED8",
];

function buildWhatsAppInvite(r: RestaurantWithStats, memberName?: string) {
  const boostTag =
    r.boostCount > 0 ? ` ⚡ BOOST BAR™ ACTIVE (+${r.boostCount * 3} power)` : "";
  const byobTag = r.isByob ? " 🍺 BYOB" : "";
  return `🌶️ THE CURRY CONGLOMERATE SUMMONS${
    memberName ? ` (from ${memberName})` : ""
  }\n\nNext Sheffield Target: *${r.name}*\n📍 ${r.address}${byobTag}${boostTag}\n🍛 Order Intel: ${
    r.signatureDish ?? "House specials"
  }\n\nDon't forget to inspect the hot wipes & 0% pint pricing!`;
}

export function QueueTab({
  restaurants,
  members,
  activeMember,
  onDataUpdated,
  onBoostTriggered,
  onSelectDossier,
  onGraduateAndBallot,
  onOpenAddModal,
  onShareText,
}: QueueTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "byob" | "boosted">("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");

  // Wheel of Spice state
  const [wheelOpen, setWheelOpen] = useState(false);
  const [weightByPower, setWeightByPower] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [winner, setWinner] = useState<RestaurantWithStats | null>(null);

  // Sheriff Woody's Night-Out Oracle state
  const [woodyOpen, setWoodyOpen] = useState(false);
  const [woodyArea, setWoodyArea] = useState("all");
  const [woodyByobOnly, setWoodyByobOnly] = useState(false);
  const [woodyPick, setWoodyPick] = useState<RestaurantWithStats | null>(null);
  const [woodyLine, setWoodyLine] = useState("");

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const allQueued = useMemo(() => {
    return restaurants
      .filter((r) => r.status === "queued")
      .sort(
        (a, b) =>
          b.queuePower - a.queuePower ||
          b.upvoteCount - a.upvoteCount ||
          a.name.localeCompare(b.name)
      );
  }, [restaurants]);

  const areas = useMemo(() => {
    const set = new Set(allQueued.map((r) => r.area));
    return Array.from(set).sort();
  }, [allQueued]);

  const filteredQueued = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allQueued.filter((r) => {
      if (filterMode === "byob" && !r.isByob) return false;
      if (filterMode === "boosted" && r.boostCount === 0) return false;
      if (areaFilter !== "all" && r.area !== areaFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.postcode.toLowerCase().includes(q) ||
        (r.signatureDish ?? "").toLowerCase().includes(q)
      );
    });
  }, [allQueued, search, filterMode, areaFilter]);

  const topTargetId = allQueued[0]?.queuePower > 0 ? allQueued[0].id : null;

  // For the roulette wheel, use up to 8 top contenders from the current filtered list so slice labels stay super crisp
  const wheelCandidates = useMemo(() => {
    const source = filteredQueued.length >= 2 ? filteredQueued : allQueued;
    return source.slice(0, 8);
  }, [filteredQueued, allQueued]);

  const myBoostedRest = useMemo(
    () =>
      allQueued.find((r) => r.id === activeMember?.boostedRestaurantId) ?? null,
    [allQueued, activeMember]
  );

  const handleToggleUpvote = async (restaurant: RestaurantWithStats) => {
    if (!activeMember || busyId) return;
    setBusyId(`up-${restaurant.id}`);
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
            ? `${activeMember.shortName} upvoted ${restaurant.name}.`
            : undefined
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBoost = async (restaurant: RestaurantWithStats) => {
    if (!activeMember || busyId) return;
    setBusyId(`boost-${restaurant.id}`);
    try {
      const res = await fetch(`/api/restaurants/${restaurant.id}/boost`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: activeMember.id }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        onBoostTriggered(json.data, restaurant, Boolean(json.boosted));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSpinWheel = () => {
    if (spinning || wheelCandidates.length === 0) return;
    setSpinning(true);
    setWinner(null);

    const pool: RestaurantWithStats[] = [];
    for (const r of wheelCandidates) {
      const weight = weightByPower ? Math.max(1, r.queuePower + 1) : 1;
      for (let i = 0; i < weight; i++) pool.push(r);
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const chosenIdx = wheelCandidates.findIndex((r) => r.id === chosen.id);

    const sliceDeg = 360 / wheelCandidates.length;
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

  const runWoodyOracle = () => {
    const pool = allQueued.filter((r) => {
      if (woodyArea !== "all" && r.area !== woodyArea) return false;
      if (woodyByobOnly && !r.isByob) return false;
      return true;
    });
    if (pool.length === 0) {
      setWoodyPick(null);
      setWoodyLine(
        "Whoa partner — no Sheffield spots match those filters! Widen your lasso."
      );
      return;
    }
    // Slightly favour boosted & upvoted spots
    const weighted: RestaurantWithStats[] = [];
    for (const r of pool) {
      const tickets = Math.max(1, r.queuePower + 2);
      for (let i = 0; i < tickets; i++) weighted.push(r);
    }
    const pick = weighted[Math.floor(Math.random() * weighted.length)];
    setWoodyPick(pick);

    if (pick.isByob) {
      setWoodyLine(
        `Saddle up, boys! ${pick.name} is BYOB — no £4.50 0% pint robberies on my watch!`
      );
    } else if (pick.boostCount > 0) {
      setWoodyLine(
        `Boost Bar™ energy detected on ${pick.name}! Get the popadoms ordered, partner.`
      );
    } else {
      setWoodyLine(
        `Reach for the naan! ${pick.name} in ${pick.area} is calling the Council tonight.`
      );
    }
  };

  const wheelGradient = useMemo(() => {
    if (wheelCandidates.length === 0) return "#1B1B24";
    const step = 360 / wheelCandidates.length;
    const stops = wheelCandidates.map((_, idx) => {
      const color = WHEEL_COLORS[idx % WHEEL_COLORS.length];
      return `${color} ${idx * step}deg ${(idx + 1) * step}deg`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [wheelCandidates]);

  return (
    <div className="space-y-3.5 pb-28">
      {/* Header Card + Boost Token Status + Tools */}
      <div className="cult-card rounded-3xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
              Sheffield Backlog · {allQueued.length} Unvisited
            </p>
            <h2 className="font-display text-xl font-extrabold text-[#F5EFE6] mt-0.5">
              The Shopping List
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/12 text-xs font-bold text-[#F5EFE6] flex items-center gap-1 shrink-0 active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5 text-[#F59E0B]" />
            Add Spot
          </button>
        </div>

        {/* Active Boost Bar™ Status Pill */}
        <div className="rounded-2xl bg-[#0D1426] border border-sky-400/30 px-3 py-2.5 flex items-center gap-2.5">
          <img
            src="/images/boost-bar.jpg"
            alt="Boost Bar™ Token"
            className="w-9 h-9 rounded-xl object-cover border border-sky-400/50 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-sky-200 flex items-center gap-1">
              <Zap className="w-3 h-3 text-[#F59E0B]" />
              Your Boost Bar™ Token (+3 Queue Power)
            </p>
            <p className="text-[11px] text-sky-200/75 truncate">
              {myBoostedRest
                ? `Currently boosting ${myBoostedRest.name} — tap any spot to move it.`
                : "Ready to deploy! Tap ⚡ Boost on your #1 pick below."}
            </p>
          </div>
        </div>

        {/* Two Functional Randomizers: Wheel of Spice & Woody's Night-Out Oracle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={allQueued.length === 0}
            onClick={() => {
              setWinner(null);
              setWheelOpen(true);
            }}
            className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#0B0B0E] font-display font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(245,158,11,0.28)] active:scale-[0.98] transition disabled:opacity-45"
          >
            <Dices className="w-4 h-4" />
            Wheel of Spice
          </button>

          <button
            type="button"
            disabled={allQueued.length === 0}
            onClick={() => {
              setWoodyPick(null);
              setWoodyLine("");
              setWoodyOpen(true);
            }}
            className="py-2.5 px-3 rounded-2xl bg-[#1D1514] border border-[#F59E0B]/40 text-[#FDE68A] font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-[0.98] transition disabled:opacity-45"
          >
            <img
              src="/images/woody-liam-curry.jpg"
              alt="Woody"
              className="w-5 h-5 rounded-full object-cover border border-[#F59E0B]/60"
            />
            Ask Woody
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8B8071] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${allQueued.length} Sheffield spots, dishes, postcodes...`}
            className="w-full rounded-2xl bg-[#14141C] border border-white/10 pl-10 pr-9 py-2.5 text-xs text-[#F5EFE6] placeholder:text-[#7D7366] outline-none focus:border-[#F59E0B]/60"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B8071]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: "all", label: `All (${allQueued.length})` },
            {
              id: "boosted",
              label: `⚡ Boosted (${allQueued.filter((r) => r.boostCount > 0).length})`,
            },
            {
              id: "byob",
              label: `🍺 BYOB (${allQueued.filter((r) => r.isByob).length})`,
            },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() =>
                setFilterMode(chip.id as "all" | "byob" | "boosted")
              }
              className={`whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-bold border transition shrink-0 ${
                filterMode === chip.id
                  ? "bg-[#D9381E] border-[#F59E0B]/60 text-white"
                  : "bg-[#14141C] border-white/10 text-[#A99D8C]"
              }`}
            >
              {chip.label}
            </button>
          ))}

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            aria-label="Filter by Sheffield area"
            className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#14141C] border border-white/10 text-[#F5EFE6] outline-none shrink-0"
          >
            <option value="all">All Areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Queue List */}
      {filteredQueued.length === 0 ? (
        <div className="cult-card rounded-3xl p-8 text-center">
          <Sparkles className="w-7 h-7 text-[#F59E0B] mx-auto mb-2" />
          <p className="font-display text-base font-bold text-[#F5EFE6]">
            No Matching Targets
          </p>
          <p className="text-xs text-[#A99D8C] mt-1">
            Clear your search or filters, or nominate a new Sheffield spot.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQueued.map((restaurant) => {
            const isTopTarget = restaurant.id === topTargetId;
            const hasUpvoted = Boolean(
              activeMember &&
                restaurant.upvoteMemberIds.includes(activeMember.id)
            );
            const hasMyBoost = Boolean(
              activeMember &&
                restaurant.boostMemberIds.includes(activeMember.id)
            );
            const boosters = restaurant.boostMemberIds
              .map((id) => memberMap.get(id)?.shortName)
              .filter(Boolean);

            return (
              <motion.article
                key={restaurant.id}
                layout
                className={`rounded-3xl p-4 transition ${
                  isTopTarget
                    ? "bg-gradient-to-br from-[#231B11] via-[#171620] to-[#141419] border border-[#F59E0B]/55 shadow-[0_12px_32px_rgba(245,158,11,0.14)]"
                    : restaurant.boostCount > 0
                    ? "bg-gradient-to-br from-[#101A2E] via-[#151520] to-[#141419] border border-sky-400/40"
                    : "cult-card"
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Queue Power / Upvote Column */}
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      disabled={busyId !== null}
                      onClick={() => void handleToggleUpvote(restaurant)}
                      className={`w-14 py-2 rounded-2xl border flex flex-col items-center justify-center transition ${
                        hasUpvoted
                          ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B]"
                          : "bg-[#0D0D13] border-white/12 text-[#A99D8C]"
                      }`}
                    >
                      <ChevronUp className="w-4 h-4 -mb-0.5" />
                      <span className="font-mono-num text-sm font-extrabold leading-none">
                        {restaurant.queuePower}
                      </span>
                      <span className="text-[8px] uppercase tracking-wider mt-0.5">
                        {hasUpvoted ? "Voted" : "Power"}
                      </span>
                    </motion.button>

                    {/* Real Boost Bar™ +3 Power Button */}
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      disabled={busyId !== null}
                      onClick={() => void handleToggleBoost(restaurant)}
                      title="Deploy your Boost Bar™ (+3 Queue Power)"
                      className={`w-14 py-1.5 rounded-xl border text-[9px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-0.5 transition ${
                        hasMyBoost
                          ? "bg-sky-500 text-[#0B0B0E] border-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.55)]"
                          : "bg-sky-500/12 border-sky-400/35 text-sky-300 hover:bg-sky-500/22"
                      }`}
                    >
                      <Zap className="w-3 h-3" />
                      {hasMyBoost ? "ON" : "+3"}
                    </motion.button>
                  </div>

                  {/* Details */}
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
                      {boosters.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/45">
                          <Zap className="w-3 h-3 text-[#F59E0B]" /> Boosted by{" "}
                          {boosters.join(", ")}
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
                        {restaurant.upvoteCount} vote
                        {restaurant.upvoteCount === 1 ? "" : "s"}
                        {restaurant.boostCount > 0
                          ? ` · ${restaurant.boostCount} Boost Bar™`
                          : ""}
                      </span>
                      {restaurant.upvoteMemberIds.length > 0 && (
                        <div className="flex items-center -space-x-1.5">
                          {restaurant.upvoteMemberIds.map((id) => {
                            const um = memberMap.get(id);
                            return um?.avatarImage ? (
                              <img
                                key={id}
                                src={um.avatarImage}
                                alt={um.shortName}
                                title={um.name}
                                className="w-5 h-5 rounded-full object-cover border border-[#0B0B0E]"
                              />
                            ) : (
                              <span key={id} className="text-xs">
                                {um?.avatarEmoji ?? "🌶️"}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Footer: Summon Council + Share Invite */}
                <div className="mt-3 pt-2.5 border-t border-white/8 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onGraduateAndBallot(restaurant)}
                    className="flex-1 py-2.5 px-3 rounded-2xl bg-[#D9381E]/18 hover:bg-[#D9381E]/28 border border-[#D9381E]/50 text-xs font-bold text-[#F5EFE6] flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                    We Ate Here — Rate It
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onShareText(
                        buildWhatsAppInvite(restaurant, activeMember?.name),
                        `Invite for ${restaurant.name}`
                      )
                    }
                    className="py-2.5 px-3 rounded-2xl bg-white/6 border border-white/10 text-xs font-semibold text-[#C7BCAE] hover:text-[#F5EFE6] flex items-center gap-1 active:scale-95 transition"
                    title="Share curry night invite"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Invite
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* === THE WHEEL OF SPICE MODAL === */}
      <AnimatePresence>
        {wheelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => !spinning && setWheelOpen(false)}
            className="fixed inset-0 z-[112] bg-black/86 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#F59E0B]/35 bg-[#121218] p-5 text-center shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="text-left">
                  <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                    Top {wheelCandidates.length} Contenders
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

              <div className="flex items-center justify-center mb-3">
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => setWeightByPower(!weightByPower)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    weightByPower
                      ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#FDE68A]"
                      : "bg-white/6 border-white/15 text-[#A99D8C]"
                  }`}
                >
                  {weightByPower
                    ? "⚡ Weighted by Votes + Boost Bars: ON"
                    : "🎲 Pure Equal Chaos Mode"}
                </button>
              </div>

              <div className="relative w-64 h-64 mx-auto my-3">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#F59E0B]" />

                <motion.div
                  animate={{ rotate: wheelRotation }}
                  transition={{
                    duration: 3.8,
                    ease: [0.14, 0.88, 0.2, 1],
                  }}
                  style={{ background: wheelGradient }}
                  className="w-full h-full rounded-full border-4 border-[#F59E0B] shadow-[0_0_40px_rgba(217,56,30,0.45)] relative overflow-hidden"
                >
                  {wheelCandidates.map((r, idx) => {
                    const sliceDeg = 360 / wheelCandidates.length;
                    const angle = idx * sliceDeg + sliceDeg / 2;
                    return (
                      <div
                        key={r.id}
                        style={{ transform: `rotate(${angle}deg)` }}
                        className="absolute inset-0 flex items-start justify-center pt-5 pointer-events-none"
                      >
                        <span className="text-[10px] font-extrabold text-[#F5EFE6] max-w-[74px] truncate bg-black/45 px-1.5 py-0.5 rounded">
                          {r.boostCount > 0 ? "⚡" : ""}
                          {r.name}
                        </span>
                      </div>
                    );
                  })}
                </motion.div>

                <div className="absolute inset-0 m-auto w-16 h-16 rounded-full border-2 border-[#F59E0B] bg-[#0B0B0E] overflow-hidden shadow-xl z-10">
                  <img
                    src="/images/wax-seal.jpg"
                    alt="Hub Seal"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <AnimatePresence mode="wait">
                {winner ? (
                  <motion.div
                    key={winner.id}
                    initial={{ scale: 0.88, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="mt-4 rounded-2xl bg-[#1D1512] border border-[#F59E0B]/55 p-3.5 space-y-2.5"
                  >
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#F59E0B] font-bold">
                      Destiny Has Spoken
                    </p>
                    <h4 className="font-display text-xl font-extrabold text-[#F5EFE6]">
                      {winner.name}
                    </h4>
                    <p className="text-xs text-[#B8AC99]">
                      {winner.area} · {winner.postcode}
                      {winner.isByob ? " · BYOB" : ""}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={handleSpinWheel}
                        className="py-2.5 rounded-xl bg-white/8 text-xs font-bold text-[#F5EFE6]"
                      >
                        Spin Again
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onShareText(
                            buildWhatsAppInvite(winner, activeMember?.name),
                            `Wheel Winner: ${winner.name}`
                          )
                        }
                        className="py-2.5 rounded-xl bg-emerald-600/25 border border-emerald-400/40 text-xs font-bold text-emerald-200"
                      >
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWheelOpen(false);
                          onGraduateAndBallot(winner);
                        }}
                        className="py-2.5 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white"
                      >
                        Rate It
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

      {/* === SHERIFF WOODY LIAM'S NIGHT-OUT ORACLE MODAL === */}
      <AnimatePresence>
        {woodyOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setWoodyOpen(false)}
            className="fixed inset-0 z-[112] bg-black/86 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#F59E0B]/35 bg-[#121218] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.img
                    animate={
                      woodyPick
                        ? { rotate: [-4, 4, -2, 0], scale: [1, 1.07, 1] }
                        : {}
                    }
                    transition={{ duration: 0.6 }}
                    src="/images/woody-liam-curry.jpg"
                    alt="Sheriff Woody Liam"
                    className="w-12 h-12 rounded-2xl object-cover border-2 border-[#F59E0B]/60"
                  />
                  <div>
                    <p className="text-[10px] font-display uppercase tracking-[0.2em] text-[#F59E0B] font-bold">
                      Sheriff Woody Liam
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#F5EFE6]">
                      Night-Out Curry Oracle
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWoodyOpen(false)}
                  className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
                  aria-label="Close Woody Oracle"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Night-Out Filters */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Sheffield Area
                  </label>
                  <select
                    value={woodyArea}
                    onChange={(e) => setWoodyArea(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs text-[#F5EFE6] outline-none"
                  >
                    <option value="all">Anywhere in Sheffield</option>
                    {areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() => setWoodyByobOnly(!woodyByobOnly)}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-bold transition ${
                      woodyByobOnly
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                        : "bg-[#0B0B0E] border-white/15 text-[#A99D8C]"
                    }`}
                  >
                    {woodyByobOnly ? "🍺 BYOB Only: ON" : "🍺 BYOB Only: OFF"}
                  </button>
                </div>
              </div>

              {woodyPick ? (
                <motion.div
                  key={woodyPick.id}
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="rounded-2xl bg-[#1A1412] border border-[#F59E0B]/45 p-4 space-y-2.5"
                >
                  <p className="text-xs italic text-[#FDE68A] leading-relaxed">
                    &ldquo;{woodyLine}&rdquo;
                  </p>
                  <div className="pt-2 border-t border-white/8">
                    <h4 className="font-display text-xl font-extrabold text-[#F5EFE6]">
                      {woodyPick.name}
                    </h4>
                    <p className="text-xs text-[#A99D8C] mt-0.5">
                      {woodyPick.address}
                    </p>
                    {woodyPick.signatureDish && (
                      <p className="text-xs text-[#D5C9B8] mt-1.5">
                        🍛 {woodyPick.signatureDish}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onShareText(
                          buildWhatsAppInvite(woodyPick, activeMember?.name),
                          `Woody's Pick: ${woodyPick.name}`
                        )
                      }
                      className="py-2.5 rounded-xl bg-emerald-600/25 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share to Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWoodyOpen(false);
                        onGraduateAndBallot(woodyPick);
                      }}
                      className="py-2.5 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white"
                    >
                      We&apos;re Going!
                    </button>
                  </div>
                </motion.div>
              ) : (
                woodyLine && (
                  <p className="text-xs text-amber-300 text-center">
                    {woodyLine}
                  </p>
                )
              )}

              <button
                type="button"
                onClick={runWoodyOracle}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#D9381E] text-[#0B0B0E] font-display font-extrabold uppercase tracking-wider text-sm active:scale-[0.98] transition"
              >
                {woodyPick ? "Draw Another Spot" : "Let Sheriff Woody Pick"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
