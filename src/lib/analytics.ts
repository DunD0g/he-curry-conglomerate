import { SCORE_CATEGORIES, type CategoryKey } from "./scoring";
import type {
  MemberPublic,
  PredictionRecord,
  RestaurantWithStats,
  TribunalRecord,
} from "@/types";

export interface PairCompatibility {
  memberA: string;
  memberB: string;
  sharedRestaurants: number;
  matchPercent: number | null; // 0-100
  avgGap: number | null;
  biggestClashCategory: string | null;
}

export interface HotTakeRecord {
  restaurantId: string;
  restaurantName: string;
  memberId: string;
  categoryKey: CategoryKey;
  categoryLabel: string;
  memberScore: number;
  councilAverage: number;
  delta: number; // signed (negative = harsher, positive = more generous)
  absDelta: number;
}

export interface BookieStanding {
  member: MemberPublic;
  totalPoints: number;
  settledBets: number;
  activeBets: number;
  avgPoints: number | null;
}

export interface GradedPrediction {
  prediction: PredictionRecord;
  totalPoints: number;
  scorePoints: number;
  pricePoints: number;
  wipesPoints: number;
  zeroBeerPoints: number;
}

export function getTribunalVerdict(tribunal: TribunalRecord): {
  status: "contested" | "upheld" | "on_trial";
  label: string;
  guiltyCount: number;
  fairCount: number;
  totalVotes: number;
} {
  const entries = Object.values(tribunal.votes);
  const guiltyCount = entries.filter((v) => v === "guilty").length;
  const fairCount = entries.filter((v) => v === "fair").length;
  const totalVotes = guiltyCount + fairCount;

  if (totalVotes >= 2 && guiltyCount > fairCount) {
    return {
      status: "contested",
      label: "CONTESTED BALLOT",
      guiltyCount,
      fairCount,
      totalVotes,
    };
  }
  if (totalVotes >= 2 && fairCount > guiltyCount) {
    return {
      status: "upheld",
      label: "VERDICT UPHELD",
      guiltyCount,
      fairCount,
      totalVotes,
    };
  }
  return {
    status: "on_trial",
    label: "ON TRIAL",
    guiltyCount,
    fairCount,
    totalVotes,
  };
}

export function gradePrediction(
  prediction: PredictionRecord,
  restaurant: RestaurantWithStats
): GradedPrediction | null {
  if (restaurant.status !== "visited" || restaurant.stats.overallAverage === null) {
    return null;
  }

  const actualScore = restaurant.stats.overallAverage;
  const scoreDiff = Math.abs(prediction.predictedScore - actualScore);
  const scorePoints = Math.max(0, Math.round(40 - scoreDiff * 20));

  let pricePoints = 0;
  if (restaurant.stats.avgPricePerPerson !== null) {
    const priceDiff = Math.abs(
      prediction.predictedPrice - restaurant.stats.avgPricePerPerson
    );
    pricePoints = Math.max(0, Math.round(25 - priceDiff * 2.5));
  }

  const actualWipesProvided = restaurant.stats.noWipesViolations === 0;
  const wipesPoints =
    prediction.predictedWipes === actualWipesProvided ? 20 : 0;

  let zeroBeerPoints = 0;
  if (restaurant.stats.avgZeroBeerPrice !== null) {
    const actualZeroOverFour = restaurant.stats.avgZeroBeerPrice >= 4.0;
    zeroBeerPoints =
      prediction.predictedZeroOverFour === actualZeroOverFour ? 15 : 0;
  } else {
    // Refund half points if nobody logged a 0% beer price
    zeroBeerPoints = 8;
  }

  return {
    prediction,
    totalPoints: scorePoints + pricePoints + wipesPoints + zeroBeerPoints,
    scorePoints,
    pricePoints,
    wipesPoints,
    zeroBeerPoints,
  };
}

export function computeBookieStandings(
  restaurants: RestaurantWithStats[],
  members: MemberPublic[]
): BookieStanding[] {
  const byMember = new Map<
    string,
    { totalPoints: number; settledBets: number; activeBets: number }
  >();
  for (const m of members) {
    byMember.set(m.id, { totalPoints: 0, settledBets: 0, activeBets: 0 });
  }

  for (const r of restaurants) {
    for (const p of r.predictions) {
      const bucket = byMember.get(p.memberId);
      if (!bucket) continue;
      const graded = gradePrediction(p, r);
      if (graded) {
        bucket.totalPoints += graded.totalPoints;
        bucket.settledBets += 1;
      } else {
        bucket.activeBets += 1;
      }
    }
  }

  return members
    .map((member) => {
      const b = byMember.get(member.id)!;
      return {
        member,
        totalPoints: b.totalPoints,
        settledBets: b.settledBets,
        activeBets: b.activeBets,
        avgPoints:
          b.settledBets > 0 ? Math.round(b.totalPoints / b.settledBets) : null,
      };
    })
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.activeBets - a.activeBets ||
        a.member.name.localeCompare(b.member.name)
    );
}

export function computeRivalryMatrix(
  restaurants: RestaurantWithStats[],
  members: MemberPublic[]
): {
  pairs: Map<string, PairCompatibility>;
  twinsByMember: Map<
    string,
    { twin: MemberPublic | null; twinMatch: number | null; nemesis: MemberPublic | null; nemesisMatch: number | null }
  >;
  hotTakes: HotTakeRecord[];
} {
  const visited = restaurants.filter(
    (r) => r.status === "visited" && r.ballots.length >= 2
  );
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const pairs = new Map<string, PairCompatibility>();

  for (let i = 0; i < members.length; i++) {
    for (let j = 0; j < members.length; j++) {
      if (i === j) continue;
      const a = members[i].id;
      const b = members[j].id;

      let shared = 0;
      let totalCatDiff = 0;
      let catComparisons = 0;
      const catDiffSums = new Map<string, number>();

      for (const rest of visited) {
        const ba = rest.ballots.find((x) => x.memberId === a);
        const bb = rest.ballots.find((x) => x.memberId === b);
        if (!ba || !bb) continue;
        shared++;
        for (const cat of SCORE_CATEGORIES) {
          const diff = Math.abs(ba[cat.key] - bb[cat.key]);
          totalCatDiff += diff;
          catComparisons++;
          catDiffSums.set(
            cat.label,
            (catDiffSums.get(cat.label) ?? 0) + diff
          );
        }
      }

      if (shared === 0 || catComparisons === 0) {
        pairs.set(`${a}__${b}`, {
          memberA: a,
          memberB: b,
          sharedRestaurants: 0,
          matchPercent: null,
          avgGap: null,
          biggestClashCategory: null,
        });
      } else {
        const avgGap = totalCatDiff / catComparisons;
        // 0 gap -> 100%, 4.5+ avg gap -> 0%
        const matchPercent = Math.max(
          0,
          Math.min(100, Math.round(100 - avgGap * 22))
        );
        let biggestClashCategory: string | null = null;
        let maxSum = -1;
        for (const [label, sum] of catDiffSums.entries()) {
          if (sum > maxSum) {
            maxSum = sum;
            biggestClashCategory = label;
          }
        }
        pairs.set(`${a}__${b}`, {
          memberA: a,
          memberB: b,
          sharedRestaurants: shared,
          matchPercent,
          avgGap: Math.round(avgGap * 100) / 100,
          biggestClashCategory,
        });
      }
    }
  }

  const twinsByMember = new Map<
    string,
    {
      twin: MemberPublic | null;
      twinMatch: number | null;
      nemesis: MemberPublic | null;
      nemesisMatch: number | null;
    }
  >();

  for (const m of members) {
    const myPairs = members
      .filter((other) => other.id !== m.id)
      .map((other) => pairs.get(`${m.id}__${other.id}`))
      .filter(
        (p): p is PairCompatibility =>
          Boolean(p) && p!.matchPercent !== null
      )
      .sort((x, y) => (y.matchPercent ?? 0) - (x.matchPercent ?? 0));

    if (myPairs.length === 0) {
      twinsByMember.set(m.id, {
        twin: null,
        twinMatch: null,
        nemesis: null,
        nemesisMatch: null,
      });
    } else {
      const best = myPairs[0];
      const worst = myPairs[myPairs.length - 1];
      twinsByMember.set(m.id, {
        twin: memberMap.get(best.memberB) ?? null,
        twinMatch: best.matchPercent,
        nemesis:
          myPairs.length >= 2 ? memberMap.get(worst.memberB) ?? null : null,
        nemesisMatch: myPairs.length >= 2 ? worst.matchPercent : null,
      });
    }
  }

  // Wildest Hot Takes (largest individual category deviations from Council average)
  const hotTakes: HotTakeRecord[] = [];
  for (const rest of visited) {
    for (const cat of SCORE_CATEGORIES) {
      const avg = rest.stats.categoryAverages[cat.key];
      if (avg === null) continue;
      for (const b of rest.ballots) {
        const delta = Math.round((b[cat.key] - avg) * 100) / 100;
        const absDelta = Math.abs(delta);
        if (absDelta >= 1.2) {
          hotTakes.push({
            restaurantId: rest.id,
            restaurantName: rest.name,
            memberId: b.memberId,
            categoryKey: cat.key,
            categoryLabel: cat.label,
            memberScore: b[cat.key],
            councilAverage: avg,
            delta,
            absDelta,
          });
        }
      }
    }
  }
  hotTakes.sort((a, b) => b.absDelta - a.absDelta);

  return { pairs, twinsByMember, hotTakes: hotTakes.slice(0, 5) };
}
