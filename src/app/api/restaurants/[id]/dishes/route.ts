import { NextRequest, NextResponse } from "next/server";
import { addDish, deleteDish, getBootstrapData } from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: restaurantId } = await context.params;
    const body = await req.json();
    const { memberId, dishName, verdict = "must_order", note } = body as {
      memberId?: string;
      dishName?: string;
      verdict?: "must_order" | "solid" | "skip";
      note?: string;
    };

    if (!memberId || !dishName || !dishName.trim()) {
      return NextResponse.json(
        { error: "memberId and dishName are required" },
        { status: 400 }
      );
    }

    const safeVerdict =
      verdict === "solid" || verdict === "skip" ? verdict : "must_order";

    await addDish({
      restaurantId,
      memberId,
      dishName,
      verdict: safeVerdict,
      note: note || null,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Add dish error:", err);
    return NextResponse.json(
      { error: "Failed to log dish" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const dishId = searchParams.get("dishId");
    if (!dishId) {
      return NextResponse.json(
        { error: "dishId is required" },
        { status: 400 }
      );
    }
    await deleteDish(dishId);
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Delete dish error:", err);
    return NextResponse.json(
      { error: "Failed to delete dish" },
      { status: 500 }
    );
  }
}
