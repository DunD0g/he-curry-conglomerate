import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData, upsertPrediction } from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      restaurantId,
      memberId,
      predictedScore,
      predictedPrice,
      predictedWipes,
      predictedZeroOverFour,
    } = body;

    if (!restaurantId || !memberId) {
      return NextResponse.json(
        { error: "restaurantId and memberId are required" },
        { status: 400 }
      );
    }

    const scoreNum = Math.max(
      1,
      Math.min(10, Math.round((Number(predictedScore) || 7) * 2) / 2)
    );
    const priceNum = Math.max(
      10,
      Math.min(120, Math.round((Number(predictedPrice) || 40) * 2) / 2)
    );

    await upsertPrediction({
      restaurantId,
      memberId,
      predictedScore: scoreNum,
      predictedPrice: priceNum,
      predictedWipes: Boolean(predictedWipes),
      predictedZeroOverFour: Boolean(predictedZeroOverFour),
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Prediction error:", err);
    return NextResponse.json(
      { error: "Failed to lock in Bet the Line prediction" },
      { status: 500 }
    );
  }
}
