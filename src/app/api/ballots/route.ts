import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData, upsertBallot } from "@/db/store";
import { calculatePriceScore } from "@/lib/scoring";

export const dynamic = "force-dynamic";

function clampScore(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 5;
  const clamped = Math.max(0, Math.min(10, n));
  return Math.round(clamped * 2) / 2;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      restaurantId,
      memberId,
      ambience,
      price,
      pricePerPerson,
      priceManualOverride = false,
      service,
      starters,
      mains,
      popadoms,
      afterCare,
      hotWipesProvided,
      mintsProvided = false,
      afterCareNote,
      drinks,
      zeroBeerPrice,
      gingerBeerStatus = "untested",
      drinksNote,
      overallNotes,
    } = body;

    if (!restaurantId || !memberId) {
      return NextResponse.json(
        { error: "restaurantId and memberId are required" },
        { status: 400 }
      );
    }

    const parsedPpp =
      pricePerPerson !== null &&
      pricePerPerson !== undefined &&
      pricePerPerson !== ""
        ? Number(pricePerPerson)
        : null;

    const finalPrice =
      !priceManualOverride && parsedPpp !== null && Number.isFinite(parsedPpp)
        ? calculatePriceScore(parsedPpp)
        : clampScore(price);

    const parsedZeroBeer =
      zeroBeerPrice !== null &&
      zeroBeerPrice !== undefined &&
      zeroBeerPrice !== ""
        ? Number(zeroBeerPrice)
        : null;

    const ballot = await upsertBallot({
      restaurantId,
      memberId,
      ambience: clampScore(ambience),
      price: finalPrice,
      pricePerPerson:
        parsedPpp !== null && Number.isFinite(parsedPpp) ? parsedPpp : null,
      priceManualOverride: Boolean(priceManualOverride),
      service: clampScore(service),
      starters: clampScore(starters),
      mains: clampScore(mains),
      popadoms: clampScore(popadoms),
      afterCare: clampScore(afterCare),
      hotWipesProvided:
        typeof hotWipesProvided === "boolean" ? hotWipesProvided : null,
      mintsProvided: Boolean(mintsProvided),
      afterCareNote:
        typeof afterCareNote === "string" && afterCareNote.trim()
          ? afterCareNote.trim()
          : null,
      drinks: clampScore(drinks),
      zeroBeerPrice:
        parsedZeroBeer !== null && Number.isFinite(parsedZeroBeer)
          ? parsedZeroBeer
          : null,
      gingerBeerStatus:
        typeof gingerBeerStatus === "string" ? gingerBeerStatus : "untested",
      drinksNote:
        typeof drinksNote === "string" && drinksNote.trim()
          ? drinksNote.trim()
          : null,
      overallNotes:
        typeof overallNotes === "string" && overallNotes.trim()
          ? overallNotes.trim()
          : null,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, ballot, data });
  } catch (err) {
    console.error("Upsert ballot error:", err);
    return NextResponse.json(
      { error: "Failed to seal Council ballot" },
      { status: 500 }
    );
  }
}
