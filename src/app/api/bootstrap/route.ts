import { NextResponse } from "next/server";
import { getBootstrapData } from "@/db/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getBootstrapData();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("Bootstrap error:", err);
    return NextResponse.json(
      { error: "Failed to summon Conglomerate archives" },
      { status: 500 }
    );
  }
}
