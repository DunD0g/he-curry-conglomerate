import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData, toggleBoost } from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { memberId } = body as { memberId?: string };

    if (!memberId) {
      return NextResponse.json(
        { error: "memberId is required" },
        { status: 400 }
      );
    }

    const result = await toggleBoost(id, memberId);
    const data = await getBootstrapData();
    return NextResponse.json({
      ok: true,
      boosted: result.boosted,
      movedFromId: result.movedFromId,
      data,
    });
  } catch (err) {
    console.error("Toggle boost error:", err);
    return NextResponse.json(
      { error: "Failed to deploy Boost Bar™" },
      { status: 500 }
    );
  }
}
