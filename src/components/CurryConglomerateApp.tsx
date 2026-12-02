"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  ChevronDown,
  ListChecks,
  Map as MapIcon,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { LeaderboardTab } from "./LeaderboardTab";
import { QueueTab } from "./QueueTab";
import { SheffieldMapTab } from "./SheffieldMapTab";
import { StatsTab } from "./StatsTab";
import { IdentityPickerModal } from "./IdentityPickerModal";
import { CouncilRosterModal } from "./CouncilRosterModal";
import { LoreEditorModal } from "./LoreEditorModal";
import { BallotDrawer } from "./BallotDrawer";
import { RestaurantDossierModal } from "./RestaurantDossierModal";
import { AddRestaurantModal } from "./AddRestaurantModal";
import { CompareModal } from "./CompareModal";
import { VerdictPosterModal } from "./VerdictPosterModal";
import { BetTheLineModal } from "./BetTheLineModal";
import {
  EffectsOverlay,
  type CelebrationPayload,
  type ToastItem,
} from "./EffectsOverlay";
import type {
  AppBootstrapPayload,
  RestaurantRecord,
  RestaurantWithStats,
} from "@/types";

type NavTab = "leaderboard" | "queue" | "map" | "stats";

const STORAGE_MEMBER_KEY = "curry-conglomerate-active-member";

export function CurryConglomerateApp({
  initialData,
}: {
  initialData: AppBootstrapPayload;
}) {
  const [data, setData] = useState<AppBootstrapPayload>(initialData);
  const [activeTab, setActiveTab] = useState<NavTab>("leaderboard");
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);
  const [identityReady, setIdentityReady] = useState(false);
  const [identityModalOpen, setIdentityModalOpen] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [loreOpen, setLoreOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [addModalState, setAddModalState] = useState<{
    open: boolean;
    defaultStatus: "queued" | "visited";
  }>({ open: false, defaultStatus: "queued" });

  const [dossierId, setDossierId] = useState<string | null>(null);
  const [ballotRestId, setBallotRestId] = useState<string | null>(null);
  const [posterRestId, setPosterRestId] = useState<string | null>(null);
  const [betLineRestId, setBetLineRestId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(
    null
  );

  useEffect(() => {
    try {
      const savedId = window.localStorage.getItem(STORAGE_MEMBER_KEY);
      if (savedId && initialData.members.some((m) => m.id === savedId)) {
        setActiveMemberId(savedId);
      } else {
        setIdentityModalOpen(true);
      }
    } catch {
      setIdentityModalOpen(true);
    } finally {
      setIdentityReady(true);
    }
  }, [initialData.members]);

  const activeMember = useMemo(
    () => data.members.find((m) => m.id === activeMemberId) ?? null,
    [data.members, activeMemberId]
  );

  const dossierRestaurant = useMemo(
    () => data.restaurants.find((r) => r.id === dossierId) ?? null,
    [data.restaurants, dossierId]
  );

  const ballotRestaurant = useMemo(
    () => data.restaurants.find((r) => r.id === ballotRestId) ?? null,
    [data.restaurants, ballotRestId]
  );

  const posterRestaurant = useMemo(
    () => data.restaurants.find((r) => r.id === posterRestId) ?? null,
    [data.restaurants, posterRestId]
  );

  const betLineRestaurant = useMemo(
    () => data.restaurants.find((r) => r.id === betLineRestId) ?? null,
    [data.restaurants, betLineRestId]
  );

  const pickLoreQuote = useCallback(
    (
      tag: AppBootstrapPayload["lore"][number]["triggerTag"],
      fallback: string
    ) => {
      const matches = data.lore.filter(
        (l) => l.enabled && l.triggerTag === tag
      );
      if (matches.length === 0) return fallback;
      return matches[Math.floor(Math.random() * matches.length)].quote;
    },
    [data.lore]
  );

  const pushToast = useCallback(
    (title: string, subtitle?: string, tone: ToastItem["tone"] = "gold") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  const handleShareText = async (text: string, label: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: label, text });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        pushToast(
          "Copied for Group Chat!",
          `${label} copied — paste straight into WhatsApp.`,
          "gold"
        );
        return;
      }
    } catch {
      // User cancelled native share sheet or clipboard unavailable
    }
  };

  const refreshLive = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (res.ok) {
        const next: AppBootstrapPayload = await res.json();
        setData(next);
        pushToast(
          "Council Synced",
          pickLoreQuote("ginger_beer", "How did the finer beer taste?"),
          "gold"
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectIdentity = (memberId: string) => {
    setActiveMemberId(memberId);
    setIdentityModalOpen(false);
    try {
      window.localStorage.setItem(STORAGE_MEMBER_KEY, memberId);
    } catch {
      // ignore
    }
    const chosen = data.members.find((m) => m.id === memberId);
    if (chosen) {
      pushToast(`Welcome, ${chosen.name}`, chosen.nickname, "gold");
    }
  };

  const handleBoostTriggered = (
    nextData: AppBootstrapPayload,
    restaurant: RestaurantWithStats,
    boosted: boolean
  ) => {
    setData(nextData);
    if (boosted) {
      setCelebration({
        type: "boost_bar",
        headline: `${restaurant.name} BOOSTED!`,
        badgeText: `+3 Queue Power · ${activeMember?.shortName ?? "Council"}'s Boost Bar™`,
        subline: pickLoreQuote(
          "boost_bar",
          "Boost Bar™ deployed — +3 Queue Power locked in!"
        ),
      });
    } else {
      pushToast(
        "Boost Bar™ Recalled",
        `Your +3 Boost Bar™ token is ready to deploy on another Sheffield spot.`,
        "boost"
      );
    }
  };

  const handleGraduateAndBallot = async (restaurant: RestaurantWithStats) => {
    const res = await fetch(`/api/restaurants/${restaurant.id}/graduate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitDate: new Date().toISOString().slice(0, 10),
      }),
    });
    const json = await res.json();
    if (res.ok && json.data) {
      setData(json.data);
      setDossierId(null);
      setActiveTab("leaderboard");
      setBallotRestId(restaurant.id);
      pushToast(
        `Council Summoned for ${restaurant.name}!`,
        "Cast your 8-category ballot now (any Boost Bars™ used here were refunded).",
        "crimson"
      );
    }
  };

  const handleBallotSaved = (
    nextData: AppBootstrapPayload,
    savedAverage: number,
    restaurantName: string,
    triggers: { noWipes: boolean; zeroBeerCrime: boolean; gingerBeer: boolean }
  ) => {
    const prevTopScore = Math.max(
      0,
      ...data.restaurants
        .filter((r) => r.status === "visited")
        .map((r) => r.stats.overallAverage ?? 0)
    );
    const updatedRest = nextData.restaurants.find(
      (r) => r.id === ballotRestId
    );
    const isNewTop =
      updatedRest?.stats.overallAverage !== null &&
      updatedRest?.stats.overallAverage !== undefined &&
      updatedRest.stats.overallAverage >= prevTopScore &&
      updatedRest.stats.overallAverage >= 7.0;

    setData(nextData);
    setBallotRestId(null);

    if (triggers.noWipes) {
      pushToast(
        "NO WIPES ALERT",
        pickLoreQuote(
          "no_wipes",
          "NO WIPES DETECTED — Severe After Care Penalty."
        ),
        "alert"
      );
    }
    if (triggers.zeroBeerCrime) {
      pushToast(
        "0% Beer Price Audit",
        pickLoreQuote(
          "zero_beer",
          "£4.50 for a 0%?! A crime against the Conglomerate."
        ),
        "crimson"
      );
    }

    // Dynamic ballot-aware Woody Liam reaction!
    let woodyReaction: string;
    if (triggers.noWipes) {
      woodyReaction =
        '"No hot wipes?! Reach for the sky — that\'s a certified After Care crime, partner!"';
    } else if (triggers.zeroBeerCrime) {
      woodyReaction =
        '"£4+ for a 0% pint?! Highway robbery on Sheffield soil — noted in the archives!"';
    } else if (savedAverage >= 8.5) {
      woodyReaction =
        '"Yeehaw! Best balti this side of Ecclesall Road — Sheriff Woody salutes!"';
    } else if (savedAverage < 5.5) {
      woodyReaction = `"There's a snake in this balti... brutal ${savedAverage.toFixed(
        1
      )} verdict sealed."`;
    } else {
      woodyReaction = `"Solid feast sealed by ${
        activeMember?.name ?? "the Council"
      }. ${pickLoreQuote("ginger_beer", "What about the ginger beer?")}"`;
    }

    setCelebration({
      type: isNewTop ? "top_score" : "ballot",
      headline: restaurantName,
      subline: woodyReaction,
      score: savedAverage,
    });
  };

  const handleRestaurantCreated = (
    nextData: AppBootstrapPayload,
    created: RestaurantRecord
  ) => {
    setData(nextData);
    setAddModalState((prev) => ({ ...prev, open: false }));
    if (created.status === "visited") {
      setActiveTab("leaderboard");
      setBallotRestId(created.id);
      pushToast(
        `${created.name} Logged!`,
        "Opening your 8-category Council ballot...",
        "crimson"
      );
    } else {
      setActiveTab("queue");
      pushToast(
        `${created.name} Added to Shopping List`,
        "Rally the Council or drop a Boost Bar™ on it!",
        "gold"
      );
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Trophy }> = [
    { id: "leaderboard", label: "Rankings", icon: Trophy },
    { id: "queue", label: "The Queue", icon: ListChecks },
    { id: "map", label: "Sheffield", icon: MapIcon },
    { id: "stats", label: "Council", icon: BarChart3 },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#0B0B0E] cult-bg-glow text-[#F5EFE6]">
      <div className="mx-auto max-w-lg min-h-[100dvh] flex flex-col relative">
        {/* Sleek, Uncluttered Top Header */}
        <header className="sticky top-0 z-40 pt-safe px-3.5 pb-3 bg-[#0B0B0E]/92 backdrop-blur-xl border-b border-[#F59E0B]/15">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("leaderboard")}
              className="flex items-center gap-2.5 min-w-0 text-left"
            >
              <img
                src="/images/wax-seal.jpg"
                alt="The Curry Conglomerate"
                className="w-9 h-9 rounded-xl border border-[#F59E0B]/45 object-cover shrink-0 shadow-[0_0_16px_rgba(217,56,30,0.4)]"
              />
              <div className="min-w-0">
                <h1 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#F5EFE6] leading-tight">
                  Curry Conglomerate
                </h1>
                <p className="text-[9px] uppercase tracking-[0.18em] text-[#F59E0B] font-semibold mt-0.5">
                  Sheffield Council
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void refreshLive()}
                disabled={refreshing}
                title="Sync Live Council Data"
                className="p-2 rounded-xl bg-white/6 border border-white/10 text-[#A99D8C] hover:text-[#F5EFE6]"
                aria-label="Sync data"
              >
                <RefreshCw
                  className={`w-4 h-4 ${
                    refreshing ? "animate-spin text-[#F59E0B]" : ""
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => setIdentityModalOpen(true)}
                className="flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 rounded-xl bg-[#181822] border border-[#F59E0B]/30 text-xs font-bold text-[#F5EFE6] active:scale-95 transition"
              >
                {activeMember?.avatarImage ? (
                  <img
                    src={activeMember.avatarImage}
                    alt={activeMember.name}
                    className="w-5 h-5 rounded-md object-cover border border-[#F59E0B]/40"
                  />
                ) : (
                  <span>{activeMember?.avatarEmoji ?? "👤"}</span>
                )}
                <span className="max-w-[68px] truncate">
                  {activeMember?.shortName ?? "Seat"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#F59E0B]" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Tab Content */}
        <main className="flex-1 px-4 pt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              {activeTab === "leaderboard" && (
                <LeaderboardTab
                  restaurants={data.restaurants}
                  members={data.members}
                  activeMember={activeMember}
                  conclave={data.conclave}
                  onSelectDossier={(r) => setDossierId(r.id)}
                  onCastBallot={(r) => {
                    if (!activeMember) {
                      setIdentityModalOpen(true);
                    } else {
                      setBallotRestId(r.id);
                    }
                  }}
                  onOpenAddVisited={() =>
                    setAddModalState({ open: true, defaultStatus: "visited" })
                  }
                  onOpenCompare={() => setCompareOpen(true)}
                  onOpenBetLine={(r) => setBetLineRestId(r.id)}
                  onDataUpdated={(next, msg) => {
                    setData(next);
                    if (msg) pushToast(msg, undefined, "gold");
                  }}
                  onShareText={(txt, lbl) => void handleShareText(txt, lbl)}
                />
              )}

              {activeTab === "queue" && (
                <QueueTab
                  restaurants={data.restaurants}
                  members={data.members}
                  activeMember={activeMember}
                  onDataUpdated={(next, msg) => {
                    setData(next);
                    if (msg) pushToast(msg, undefined, "gold");
                  }}
                  onBoostTriggered={handleBoostTriggered}
                  onSelectDossier={(r) => setDossierId(r.id)}
                  onGraduateAndBallot={(r) => void handleGraduateAndBallot(r)}
                  onOpenAddModal={() =>
                    setAddModalState({ open: true, defaultStatus: "queued" })
                  }
                  onShareText={(txt, lbl) => void handleShareText(txt, lbl)}
                />
              )}

              {activeTab === "map" && (
                <SheffieldMapTab
                  restaurants={data.restaurants}
                  onSelectDossier={(r) => setDossierId(r.id)}
                  onCastBallot={(r) => {
                    if (!activeMember) {
                      setIdentityModalOpen(true);
                    } else {
                      setBallotRestId(r.id);
                    }
                  }}
                />
              )}

              {activeTab === "stats" && (
                <StatsTab
                  restaurants={data.restaurants}
                  members={data.members}
                  onOpenRoster={() => setRosterOpen(true)}
                  onOpenLoreEditor={() => setLoreOpen(true)}
                  onOpenCompare={() => setCompareOpen(true)}
                  onSelectDossier={(r) => setDossierId(r.id)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Crisp 4-Tab Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-50 px-3 pb-safe pt-2 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/96 to-transparent">
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#14141C]/95 backdrop-blur-xl border border-[#F59E0B]/22 p-1.5 shadow-[0_-8px_32px_rgba(0,0,0,0.85)]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                    isActive
                      ? "text-[#F5EFE6]"
                      : "text-[#8B8071] hover:text-[#C7BCAE]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeBottomTab"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#D9381E]/32 to-[#D9381E]/14 border border-[#D9381E]/50"
                    />
                  )}
                  <Icon
                    className={`w-5 h-5 relative z-10 ${
                      isActive ? "text-[#F59E0B]" : ""
                    }`}
                  />
                  <span className="text-[10px] font-bold tracking-wide relative z-10">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Modals & Drawers */}
      <IdentityPickerModal
        open={identityReady && identityModalOpen}
        canDismiss={Boolean(activeMemberId)}
        members={data.members}
        activeMemberId={activeMemberId}
        onSelect={handleSelectIdentity}
        onClose={() => setIdentityModalOpen(false)}
      />

      <CouncilRosterModal
        open={rosterOpen}
        members={data.members}
        activeMemberId={activeMemberId}
        storageMode={data.storageMode}
        onUpdated={(next, msg) => {
          setData(next);
          pushToast(msg, undefined, "gold");
        }}
        onClose={() => setRosterOpen(false)}
      />

      <LoreEditorModal
        open={loreOpen}
        lore={data.lore}
        activeMemberId={activeMemberId}
        onUpdated={(next, msg) => {
          setData(next);
          pushToast(msg, undefined, "gold");
        }}
        onClose={() => setLoreOpen(false)}
      />

      <AddRestaurantModal
        open={addModalState.open}
        defaultStatus={addModalState.defaultStatus}
        activeMember={activeMember}
        onClose={() => setAddModalState((prev) => ({ ...prev, open: false }))}
        onCreated={handleRestaurantCreated}
      />

      <RestaurantDossierModal
        restaurant={dossierRestaurant}
        members={data.members}
        activeMemberId={activeMemberId}
        onClose={() => setDossierId(null)}
        onOpenBallot={(r) => {
          setDossierId(null);
          if (!activeMember) {
            setIdentityModalOpen(true);
          } else {
            setBallotRestId(r.id);
          }
        }}
        onGraduate={(r) => void handleGraduateAndBallot(r)}
        onShareText={(txt, lbl) => void handleShareText(txt, lbl)}
        onOpenPoster={(r) => setPosterRestId(r.id)}
        onOpenBetLine={(r) => setBetLineRestId(r.id)}
        onDataUpdated={(next, msg) => {
          setData(next);
          if (msg) pushToast(msg, undefined, "gold");
        }}
      />

      <VerdictPosterModal
        restaurant={posterRestaurant}
        onClose={() => setPosterRestId(null)}
        onToast={(title, subtitle) => pushToast(title, subtitle, "gold")}
      />

      <BetTheLineModal
        restaurant={betLineRestaurant}
        members={data.members}
        activeMember={activeMember}
        onClose={() => setBetLineRestId(null)}
        onUpdated={(next, msg) => {
          setData(next);
          pushToast(msg, undefined, "gold");
        }}
      />

      <CompareModal
        open={compareOpen}
        visited={data.restaurants.filter((r) => r.status === "visited")}
        onClose={() => setCompareOpen(false)}
      />

      <BallotDrawer
        restaurant={ballotRestaurant}
        activeMember={activeMember}
        lore={data.lore}
        onClose={() => setBallotRestId(null)}
        onSaved={handleBallotSaved}
      />

      <EffectsOverlay
        toasts={toasts}
        onDismissToast={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
        celebration={celebration}
        onCloseCelebration={() => setCelebration(null)}
      />
    </div>
  );
}
