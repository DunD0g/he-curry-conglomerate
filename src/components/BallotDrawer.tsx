"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Beer,
  CheckCircle2,
  Flame,
  Minus,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import {
  calculatePriceScore,
  GINGER_BEER_OPTIONS,
  roundToTwo,
  SCORE_CATEGORIES,
  type CategoryKey,
} from "@/lib/scoring";
import type {
  AppBootstrapPayload,
  BallotRecord,
  LoreEntryRecord,
  MemberPublic,
  RestaurantWithStats,
} from "@/types";

interface BallotDrawerProps {
  restaurant: RestaurantWithStats | null;
  activeMember: MemberPublic | null;
  lore: LoreEntryRecord[];
  onClose: () => void;
  onSaved: (
    data: AppBootstrapPayload,
    savedAverage: number,
    restaurantName: string,
    triggers: { noWipes: boolean; zeroBeerCrime: boolean; gingerBeer: boolean }
  ) => void;
}

const DEFAULT_SCORES: Record<CategoryKey, number> = {
  ambience: 7,
  price: 6,
  service: 7,
  starters: 7.5,
  mains: 7.5,
  popadoms: 7,
  afterCare: 6.5,
  drinks: 6.5,
};

export function BallotDrawer({
  restaurant,
  activeMember,
  lore,
  onClose,
  onSaved,
}: BallotDrawerProps) {
  const existingBallot: BallotRecord | undefined = useMemo(() => {
    if (!restaurant || !activeMember) return undefined;
    return restaurant.ballots.find((b) => b.memberId === activeMember.id);
  }, [restaurant, activeMember]);

  const [scores, setScores] = useState<Record<CategoryKey, number>>(DEFAULT_SCORES);
  const [pricePerPerson, setPricePerPerson] = useState<string>("40");
  const [priceManualOverride, setPriceManualOverride] = useState(false);
  const [showBillSplit, setShowBillSplit] = useState(false);
  const [totalBill, setTotalBill] = useState("");
  const [splitDiners, setSplitDiners] = useState("6");
  const [hotWipesProvided, setHotWipesProvided] = useState<boolean | null>(true);
  const [mintsProvided, setMintsProvided] = useState(true);
  const [afterCareNote, setAfterCareNote] = useState("");
  const [zeroBeerPrice, setZeroBeerPrice] = useState<string>("");
  const [gingerBeerStatus, setGingerBeerStatus] = useState<string>("untested");
  const [drinksNote, setDrinksNote] = useState("");
  const [overallNotes, setOverallNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!restaurant) return;
    if (existingBallot) {
      setScores({
        ambience: existingBallot.ambience,
        price: existingBallot.price,
        service: existingBallot.service,
        starters: existingBallot.starters,
        mains: existingBallot.mains,
        popadoms: existingBallot.popadoms,
        afterCare: existingBallot.afterCare,
        drinks: existingBallot.drinks,
      });
      setPricePerPerson(
        existingBallot.pricePerPerson !== null
          ? String(existingBallot.pricePerPerson)
          : "40"
      );
      setPriceManualOverride(existingBallot.priceManualOverride);
      setHotWipesProvided(existingBallot.hotWipesProvided);
      setMintsProvided(existingBallot.mintsProvided);
      setAfterCareNote(existingBallot.afterCareNote ?? "");
      setZeroBeerPrice(
        existingBallot.zeroBeerPrice !== null
          ? String(existingBallot.zeroBeerPrice)
          : ""
      );
      setGingerBeerStatus(existingBallot.gingerBeerStatus ?? "untested");
      setDrinksNote(existingBallot.drinksNote ?? "");
      setOverallNotes(existingBallot.overallNotes ?? "");
    } else {
      setScores({ ...DEFAULT_SCORES, price: calculatePriceScore(40) });
      setPricePerPerson("40");
      setPriceManualOverride(false);
      setHotWipesProvided(true);
      setMintsProvided(true);
      setAfterCareNote("");
      setZeroBeerPrice("");
      setGingerBeerStatus("untested");
      setDrinksNote("");
      setOverallNotes("");
    }
    setError(null);
  }, [restaurant, existingBallot]);

  const parsedPpp = Number(pricePerPerson);
  const autoPriceScore =
    Number.isFinite(parsedPpp) && parsedPpp > 0
      ? calculatePriceScore(parsedPpp)
      : scores.price;

  const effectivePriceScore = priceManualOverride ? scores.price : autoPriceScore;

  const liveAverage = useMemo(() => {
    const total =
      scores.ambience +
      effectivePriceScore +
      scores.service +
      scores.starters +
      scores.mains +
      scores.popadoms +
      scores.afterCare +
      scores.drinks;
    return roundToTwo(total / 8);
  }, [scores, effectivePriceScore]);

  const noWipesLore = useMemo(
    () =>
      lore.find((l) => l.enabled && l.triggerTag === "no_wipes")?.quote ??
      "NO WIPES DETECTED — Severe After Care Penalty.",
    [lore]
  );

  const zeroBeerLore = useMemo(
    () =>
      lore.find((l) => l.enabled && l.triggerTag === "zero_beer")?.quote ??
      "£4.50 for a 0%?! A crime against the Conglomerate.",
    [lore]
  );

  const gingerBeerLore = useMemo(
    () =>
      lore.find((l) => l.enabled && l.triggerTag === "ginger_beer")?.quote ??
      "What about the ginger beer?",
    [lore]
  );

  const parsedZeroPrice = Number(zeroBeerPrice);
  const isZeroBeerCrime =
    zeroBeerPrice !== "" && Number.isFinite(parsedZeroPrice) && parsedZeroPrice >= 4.0;

  const updateScore = (key: CategoryKey, next: number) => {
    const clamped = Math.max(0, Math.min(10, Math.round(next * 2) / 2));
    setScores((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || !activeMember) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/ballots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurant.id,
          memberId: activeMember.id,
          ambience: scores.ambience,
          price: effectivePriceScore,
          pricePerPerson:
            pricePerPerson !== "" && Number.isFinite(parsedPpp)
              ? parsedPpp
              : null,
          priceManualOverride,
          service: scores.service,
          starters: scores.starters,
          mains: scores.mains,
          popadoms: scores.popadoms,
          afterCare: scores.afterCare,
          hotWipesProvided,
          mintsProvided,
          afterCareNote,
          drinks: scores.drinks,
          zeroBeerPrice:
            zeroBeerPrice !== "" && Number.isFinite(parsedZeroPrice)
              ? parsedZeroPrice
              : null,
          gingerBeerStatus,
          drinksNote,
          overallNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to seal ballot.");
        return;
      }
      onSaved(json.data, liveAverage, restaurant.name, {
        noWipes: hotWipesProvided === false,
        zeroBeerCrime: isZeroBeerCrime,
        gingerBeer: gingerBeerStatus !== "untested",
      });
    } catch {
      setError("Network error while sealing Council ballot.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {restaurant && activeMember && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center"
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#F59E0B]/30 bg-[#101016] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between bg-[#14141C]">
              <div className="min-w-0">
                <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                  {existingBallot ? "Amend Council Ballot" : "Cast Council Ballot"} ·{" "}
                  {activeMember.name}
                </p>
                <h2 className="font-display text-lg font-bold text-[#F5EFE6] truncate">
                  {restaurant.name}
                </h2>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-[9px] uppercase tracking-wider text-[#A99D8C]">
                    Your Avg
                  </div>
                  <motion.div
                    key={liveAverage}
                    initial={{ scale: 1.25 }}
                    animate={{ scale: 1 }}
                    className="font-mono-num text-xl font-extrabold text-[#F59E0B] leading-none"
                  >
                    {liveAverage.toFixed(2)}
                  </motion.div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/8 text-[#A99D8C] hover:text-[#F5EFE6]"
                  aria-label="Close ballot drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable 8-Category Form */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {SCORE_CATEGORIES.map((cat) => {
                const value =
                  cat.key === "price" ? effectivePriceScore : scores[cat.key];
                const isPriceAuto = cat.key === "price" && !priceManualOverride;

                return (
                  <div
                    key={cat.key}
                    className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
                          {cat.label}
                          {isPriceAuto && (
                            <span className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] font-bold">
                              Auto-Curved
                            </span>
                          )}
                        </h3>
                        <p className="text-[11px] text-[#8B8071]">{cat.hint}</p>
                      </div>
                      <motion.span
                        key={`${cat.key}-${value}`}
                        initial={{ scale: 1.2 }}
                        animate={{ scale: 1 }}
                        className={`font-mono-num text-lg font-extrabold px-2.5 py-0.5 rounded-xl border ${
                          value >= 8
                            ? "text-[#F59E0B] bg-[#F59E0B]/15 border-[#F59E0B]/40"
                            : value >= 6
                            ? "text-[#F5EFE6] bg-white/8 border-white/15"
                            : "text-[#FCA5A5] bg-[#D9381E]/20 border-[#D9381E]/40"
                        }`}
                      >
                        {value.toFixed(1)}
                      </motion.span>
                    </div>

                    {/* SPECIAL CATEGORY 2: PRICE AUTO-CALCULATOR */}
                    {cat.key === "price" && (
                      <div className="rounded-xl bg-[#0D0D13] border border-[#F59E0B]/20 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <label className="text-xs font-semibold text-[#F5EFE6]">
                            Price per person (£)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[#F59E0B] font-bold text-sm">
                              £
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min="5"
                              max="150"
                              value={pricePerPerson}
                              onChange={(e) => {
                                setPricePerPerson(e.target.value);
                                const num = Number(e.target.value);
                                if (
                                  !priceManualOverride &&
                                  Number.isFinite(num) &&
                                  num > 0
                                ) {
                                  updateScore("price", calculatePriceScore(num));
                                }
                              }}
                              className="w-24 rounded-xl bg-[#191924] border border-white/15 px-3 py-1.5 font-mono-num text-sm font-bold text-[#F5EFE6] text-right outline-none focus:border-[#F59E0B]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#9E9384] gap-2">
                          <span>
                            £30=9 · £40=6 · £45=5 →{" "}
                            <strong className="text-[#F59E0B] font-mono-num">
                              {autoPriceScore.toFixed(1)}/10
                            </strong>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setShowBillSplit(!showBillSplit)}
                              className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border bg-white/5 border-white/15 text-[#FDE68A]"
                            >
                              Split Bill
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextOverride = !priceManualOverride;
                                setPriceManualOverride(nextOverride);
                                if (!nextOverride) {
                                  updateScore("price", autoPriceScore);
                                }
                              }}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                                priceManualOverride
                                  ? "bg-[#D9381E]/25 border-[#D9381E] text-[#FCA5A5]"
                                  : "bg-white/5 border-white/15 text-[#A99D8C]"
                              }`}
                            >
                              {priceManualOverride ? "Manual ON" : "Override"}
                            </button>
                          </div>
                        </div>

                        {showBillSplit && (
                          <div className="pt-2 border-t border-white/8 grid grid-cols-3 gap-2 items-end">
                            <div>
                              <label className="text-[10px] text-[#8B8071] block mb-0.5">
                                Total Bill (£)
                              </label>
                              <input
                                type="number"
                                inputMode="decimal"
                                value={totalBill}
                                onChange={(e) => {
                                  setTotalBill(e.target.value);
                                  const t = Number(e.target.value);
                                  const n = Math.max(1, Number(splitDiners) || 5);
                                  if (Number.isFinite(t) && t > 0) {
                                    const per = Math.round((t / n) * 2) / 2;
                                    setPricePerPerson(String(per));
                                    if (!priceManualOverride) {
                                      updateScore("price", calculatePriceScore(per));
                                    }
                                  }
                                }}
                                placeholder="200"
                                className="w-full rounded-lg bg-[#191924] border border-white/15 px-2.5 py-1.5 text-xs font-mono-num text-[#F5EFE6] outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#8B8071] block mb-0.5">
                                Diners
                              </label>
                              <input
                                type="number"
                                inputMode="numeric"
                                min="1"
                                max="12"
                                value={splitDiners}
                                onChange={(e) => {
                                  setSplitDiners(e.target.value);
                                  const t = Number(totalBill);
                                  const n = Math.max(1, Number(e.target.value) || 5);
                                  if (Number.isFinite(t) && t > 0) {
                                    const per = Math.round((t / n) * 2) / 2;
                                    setPricePerPerson(String(per));
                                    if (!priceManualOverride) {
                                      updateScore("price", calculatePriceScore(per));
                                    }
                                  }
                                }}
                                className="w-full rounded-lg bg-[#191924] border border-white/15 px-2.5 py-1.5 text-xs font-mono-num text-[#F5EFE6] outline-none"
                              />
                            </div>
                            <div className="text-right pb-1.5">
                              <span className="text-[10px] text-[#8B8071] block">
                                Per Person
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#F59E0B]">
                                £{pricePerPerson || "—"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Spring-Loaded Slider + Quick +/-0.5 Thumb Controls */}
                    <div
                      className={`flex items-center gap-2.5 ${
                        isPriceAuto ? "opacity-55 pointer-events-none" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateScore(cat.key, value - 0.5)}
                        className="w-9 h-9 rounded-xl bg-[#0B0B0E] border border-white/12 flex items-center justify-center text-[#F5EFE6] active:scale-90 transition shrink-0"
                        aria-label={`Decrease ${cat.label}`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={0.5}
                        value={value}
                        onChange={(e) =>
                          updateScore(cat.key, Number(e.target.value))
                        }
                        className="cult-slider flex-1"
                        aria-label={`${cat.label} score`}
                      />
                      <button
                        type="button"
                        onClick={() => updateScore(cat.key, value + 0.5)}
                        className="w-9 h-9 rounded-xl bg-[#0B0B0E] border border-white/12 flex items-center justify-center text-[#F5EFE6] active:scale-90 transition shrink-0"
                        aria-label={`Increase ${cat.label}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {/* SPECIAL CATEGORY 7: AFTER CARE (WIPES + MINTS) */}
                    {cat.key === "afterCare" && (
                      <div className="space-y-2.5 pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setHotWipesProvided(true)}
                            className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                              hotWipesProvided === true
                                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                : "bg-[#0D0D13] border-white/10 text-[#9E9384]"
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Hot Wipes Provided ✅
                          </button>
                          <button
                            type="button"
                            onClick={() => setHotWipesProvided(false)}
                            className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                              hotWipesProvided === false
                                ? "bg-red-600/25 border-red-500 text-red-300 shadow-[0_0_16px_rgba(220,38,38,0.3)]"
                                : "bg-[#0D0D13] border-white/10 text-[#9E9384]"
                            }`}
                          >
                            <AlertTriangle className="w-4 h-4" />
                            NO WIPES ❌
                          </button>
                        </div>

                        {hotWipesProvided === false && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="rounded-xl bg-red-950/60 border border-red-500/50 px-3 py-2 text-xs text-red-200 font-semibold flex items-center gap-2"
                          >
                            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                            {noWipesLore}
                          </motion.div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setMintsProvided(!mintsProvided)}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                              mintsProvided
                                ? "bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#FDE68A]"
                                : "bg-[#0D0D13] border-white/10 text-[#8B8071]"
                            }`}
                          >
                            {mintsProvided
                              ? "🍫 Mints / Chocs Provided"
                              : "No Mints / Chocolates"}
                          </button>
                          <input
                            type="text"
                            value={afterCareNote}
                            onChange={(e) => setAfterCareNote(e.target.value)}
                            placeholder='After care note (e.g. "no wipes")'
                            className="flex-1 rounded-xl bg-[#0D0D13] border border-white/12 px-3 py-1.5 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                          />
                        </div>
                      </div>
                    )}

                    {/* SPECIAL CATEGORY 8: DRINKS (0% BEER & GINGER BEER) */}
                    {cat.key === "drinks" && (
                      <div className="space-y-2.5 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="rounded-xl bg-[#0D0D13] border border-white/10 p-2.5">
                            <label className="text-[10px] uppercase tracking-wider text-[#A99D8C] flex items-center gap-1 mb-1">
                              <Beer className="w-3 h-3 text-[#F59E0B]" />
                              0% Beer / Soft Drink (£)
                            </label>
                            <div className="flex items-center gap-1">
                              <span className="text-sm font-bold text-[#F59E0B]">
                                £
                              </span>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.1"
                                min="0"
                                max="20"
                                value={zeroBeerPrice}
                                onChange={(e) => setZeroBeerPrice(e.target.value)}
                                placeholder="4.50"
                                className="w-full bg-transparent font-mono-num text-sm font-bold text-[#F5EFE6] outline-none"
                              />
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#0D0D13] border border-white/10 p-2.5">
                            <label className="text-[10px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                              Ginger / Finer Beer Status
                            </label>
                            <select
                              value={gingerBeerStatus}
                              onChange={(e) =>
                                setGingerBeerStatus(e.target.value)
                              }
                              className="w-full bg-transparent text-xs font-semibold text-[#F5EFE6] outline-none"
                            >
                              {GINGER_BEER_OPTIONS.map((opt) => (
                                <option
                                  key={opt.value}
                                  value={opt.value}
                                  className="bg-[#141419]"
                                >
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {isZeroBeerCrime && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="rounded-xl bg-[#2A1412] border border-[#D9381E]/60 px-3 py-2 text-xs text-[#FDE68A] font-semibold flex items-center gap-2"
                          >
                            <Flame className="w-4 h-4 text-[#D9381E] shrink-0" />
                            {zeroBeerLore}
                          </motion.div>
                        )}

                        <input
                          type="text"
                          value={drinksNote}
                          onChange={(e) => setDrinksNote(e.target.value)}
                          placeholder={`${gingerBeerLore} (e.g. "£4.50 per 0%")`}
                          className="w-full rounded-xl bg-[#0D0D13] border border-white/12 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Overall Verdict Note */}
              <div className="rounded-2xl bg-[#16161F] border border-white/8 p-3.5">
                <label className="text-xs font-bold text-[#F5EFE6] block mb-1.5">
                  Final Verdict Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={overallNotes}
                  onChange={(e) => setOverallNotes(e.target.value)}
                  placeholder="Any stand-out dishes, balti drama, or Boost Bar™ cravings?"
                  className="w-full rounded-xl bg-[#0D0D13] border border-white/12 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B] resize-none"
                />
              </div>

              {error && (
                <p className="text-xs text-red-400 text-center font-semibold">
                  {error}
                </p>
              )}
            </div>

            {/* Sticky Submit Footer */}
            <div className="p-4 pb-safe border-t border-white/10 bg-[#14141C]">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D9381E] via-[#C92A1E] to-[#B91C1C] text-[#F5EFE6] font-display font-bold tracking-wider uppercase text-sm shadow-[0_8px_28px_rgba(217,56,30,0.45)] active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#FDE68A]" />
                {saving
                  ? "Stamping Wax Seal..."
                  : `Seal Ballot · ${liveAverage.toFixed(2)} / 10`}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
