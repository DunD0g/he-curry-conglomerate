import type { BallotRecord, MemberPublic, RestaurantWithStats } from "@/types";

export const SCORE_CATEGORIES = [
  { key: "ambience", label: "Ambience", short: "Ambience", hint: "Lighting, vibe, booth comfort & secret-society aura" },
  { key: "price", label: "Price", short: "Price", hint: "Auto-curved: £30 = 9, £40 = 6, £45 = 5" },
  { key: "service", label: "Service", short: "Service", hint: "Speed, friendliness & banter tolerance" },
  { key: "starters", label: "Starters", short: "Starters", hint: "Onion bhajis, samosas, tandoori plates" },
  { key: "mains", label: "Mains", short: "Mains", hint: "Sauce depth, spice balance, meat tenderness & naans" },
  { key: "popadoms", label: "Popadoms", short: "Popadoms", hint: "Chutney tray elite-ness & crunch factor" },
  { key: "afterCare", label: "After care", short: "After care", hint: "Hot wipes audit & after-dinner mints/chocolates" },
  { key: "drinks", label: "Drinks", short: "Drinks", hint: "0% beer pricing, ginger beer & finer beer status" },
] as const;

export type CategoryKey = (typeof SCORE_CATEGORIES)[number]["key"];

export const GINGER_BEER_OPTIONS = [
  { value: "untested", label: "Untested", badge: "Untested" },
  { value: "available_elite", label: "Elite Ginger Beer Spotted", badge: "Elite Ginger Beer" },
  { value: "finer_beer_spotted", label: "Finer Beer Confirmed", badge: "Finer Beer Confirmed" },
  { value: "available_mid", label: "Standard / Mid Ginger Beer", badge: "Mid Ginger Beer" },
  { value: "none", label: "NO Ginger Beer (Tragedy)", badge: "No Ginger Beer" },
] as const;

/**
 * Auto-calculates Price score from Price Per Person (£):
 * Exact benchmark curve:
 *   £30 -> 9.0
 *   £40 -> 6.0  (slope -0.3 / £)
 *   £45 -> 5.0  (slope -0.2 / £)
 * Linearly interpolated/extrapolated, clamped [1, 10], rounded to nearest 0.5.
 */
export function calculatePriceScore(pricePerPerson: number): number {
  if (!Number.isFinite(pricePerPerson) || pricePerPerson <= 0) return 5;
  let raw: number;
  if (pricePerPerson <= 40) {
    raw = 9 - (pricePerPerson - 30) * 0.3;
  } else {
    raw = 6 - (pricePerPerson - 40) * 0.2;
  }
  const clamped = Math.max(1, Math.min(10, raw));
  return Math.round(clamped * 2) / 2;
}

export function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateBallotAverage(ballot: BallotRecord): number {
  const sum =
    ballot.ambience +
    ballot.price +
    ballot.service +
    ballot.starters +
    ballot.mains +
    ballot.popadoms +
    ballot.afterCare +
    ballot.drinks;
  return roundToTwo(sum / 8);
}

export function getVerdictLabel(score: number | null): {
  title: string;
  tier: "legendary" | "blessed" | "solid" | "mid" | "banished" | "unrated";
} {
  if (score === null) return { title: "Awaiting Council", tier: "unrated" };
  if (score >= 8.5) return { title: "Grand Supreme", tier: "legendary" };
  if (score >= 7.5) return { title: "Council Blessed", tier: "blessed" };
  if (score >= 6.5) return { title: "Worthy Feast", tier: "solid" };
  if (score >= 5.0) return { title: "Passable Spice", tier: "mid" };
  return { title: "Excommunicated", tier: "banished" };
}

export function computeRestaurantStats(
  ballots: BallotRecord[],
  members: MemberPublic[]
): RestaurantWithStats["stats"] {
  const memberMap = new Map(members.map((m) => [m.id, m]));

  if (ballots.length === 0) {
    return {
      overallAverage: null,
      ballotsCast: 0,
      totalCouncil: members.length || 5,
      categoryAverages: {
        ambience: null,
        price: null,
        service: null,
        starters: null,
        mains: null,
        popadoms: null,
        afterCare: null,
        drinks: null,
      },
      avgPricePerPerson: null,
      avgZeroBeerPrice: null,
      pricePerPoint: null,
      noWipesViolations: 0,
      hotWipesConfirmations: 0,
      harshestCritic: null,
      mostGenerous: null,
      controversyScore: 0,
      controversyLabel: "Unanimous",
      memberScores: [],
    };
  }

  const memberScores = ballots
    .map((b) => ({
      memberId: b.memberId,
      memberName: memberMap.get(b.memberId)?.name ?? b.memberId,
      nickname: memberMap.get(b.memberId)?.nickname ?? "",
      average: calculateBallotAverage(b),
    }))
    .sort((a, b) => b.average - a.average);

  const overallAverage = roundToTwo(
    memberScores.reduce((acc, s) => acc + s.average, 0) / memberScores.length
  );

  const avgCat = (key: CategoryKey) =>
    roundToTwo(ballots.reduce((acc, b) => acc + b[key], 0) / ballots.length);

  const categoryAverages = {
    ambience: avgCat("ambience"),
    price: avgCat("price"),
    service: avgCat("service"),
    starters: avgCat("starters"),
    mains: avgCat("mains"),
    popadoms: avgCat("popadoms"),
    afterCare: avgCat("afterCare"),
    drinks: avgCat("drinks"),
  };

  const priceValues = ballots
    .map((b) => b.pricePerPerson)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgPricePerPerson =
    priceValues.length > 0
      ? roundToTwo(priceValues.reduce((a, b) => a + b, 0) / priceValues.length)
      : null;

  const zeroBeerValues = ballots
    .map((b) => b.zeroBeerPrice)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgZeroBeerPrice =
    zeroBeerValues.length > 0
      ? roundToTwo(
          zeroBeerValues.reduce((a, b) => a + b, 0) / zeroBeerValues.length
        )
      : null;

  const pricePerPoint =
    avgPricePerPerson !== null && overallAverage > 0
      ? roundToTwo(avgPricePerPerson / overallAverage)
      : null;

  const noWipesViolations = ballots.filter(
    (b) => b.hotWipesProvided === false
  ).length;
  const hotWipesConfirmations = ballots.filter(
    (b) => b.hotWipesProvided === true
  ).length;

  const harshestCritic =
    memberScores.length > 0 ? memberScores[memberScores.length - 1] : null;
  const mostGenerous = memberScores.length > 0 ? memberScores[0] : null;

  // Controversy meter: spread + std dev across ballots (0-100 scale)
  let controversyScore = 0;
  if (memberScores.length >= 2) {
    const spread =
      memberScores[0].average - memberScores[memberScores.length - 1].average;
    // Also factor max category disagreement
    const catSpreads = SCORE_CATEGORIES.map((c) => {
      const vals = ballots.map((b) => b[c.key]);
      return Math.max(...vals) - Math.min(...vals);
    });
    const maxCatSpread = Math.max(...catSpreads);
    controversyScore = Math.min(
      100,
      Math.round(spread * 22 + maxCatSpread * 7)
    );
  }

  let controversyLabel = "Awaiting Quorum";
  if (memberScores.length >= 2) {
    if (controversyScore >= 70) controversyLabel = "Civil War";
    else if (controversyScore >= 45) controversyLabel = "Heated Debate";
    else if (controversyScore >= 20) controversyLabel = "Mild Spice Clash";
    else controversyLabel = "Sacred Harmony";
  }

  return {
    overallAverage,
    ballotsCast: ballots.length,
    totalCouncil: members.length || 5,
    categoryAverages,
    avgPricePerPerson,
    avgZeroBeerPrice,
    pricePerPoint,
    noWipesViolations,
    hotWipesConfirmations,
    harshestCritic,
    mostGenerous,
    controversyScore,
    controversyLabel,
    memberScores,
  };
}
