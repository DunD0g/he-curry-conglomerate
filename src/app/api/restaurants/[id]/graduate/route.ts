import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData, graduateRestaurant } from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const visitDate =
      typeof body?.visitDate === "string" && body.visitDate
        ? body.visitDate
        : new Date().toISOString().slice(0, 10);

    const ok = await graduateRestaurant(id, visitDate);
    if (!ok) {
      return NextResponse.json(
        { error: "Restaurant not found" },
        { status: 404 }
      );
    }

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Graduate restaurant error:", err);
    return NextResponse.json(
      { error: "Failed to summon Council for restaurant" },
      { status: 500 }
    );
  }
}
