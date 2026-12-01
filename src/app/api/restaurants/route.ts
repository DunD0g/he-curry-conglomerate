import { NextRequest, NextResponse } from "next/server";
import { createRestaurant, getBootstrapData } from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      address,
      area,
      postcode,
      lat,
      lng,
      status = "queued",
      visitDate,
      isByob = false,
      signatureDish,
      triviaFact,
      nominatedById,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Restaurant name is required" },
        { status: 400 }
      );
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const finalLat = Number.isFinite(parsedLat) ? parsedLat : 53.3811;
    const finalLng = Number.isFinite(parsedLng) ? parsedLng : -1.4701;

    const created = await createRestaurant({
      name,
      address: address || `${area || "Sheffield"}, ${postcode || "S1"}`,
      area: area || "Sheffield",
      postcode: postcode || "S1",
      lat: finalLat,
      lng: finalLng,
      status: status === "visited" ? "visited" : "queued",
      visitDate: visitDate || null,
      isByob: Boolean(isByob),
      signatureDish: signatureDish || null,
      triviaFact: triviaFact || null,
      nominatedById: nominatedById || null,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, restaurant: created, data });
  } catch (err) {
    console.error("Create restaurant error:", err);
    return NextResponse.json(
      { error: "Failed to add curry house" },
      { status: 500 }
    );
  }
}
