import { NextRequest, NextResponse } from "next/server";
import {
  clearConclavePlan,
  getBootstrapData,
  saveConclavePlan,
  setConclaveRsvp,
} from "@/db/store";
import type { RsvpStatus } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      restaurantId,
      eventDate,
      eventTime = "19:30",
      preDrinksNote,
      resetRsvps = false,
      creatorMemberId,
    } = body;

    if (!eventDate || typeof eventDate !== "string") {
      return NextResponse.json(
        { error: "eventDate is required" },
        { status: 400 }
      );
    }

    await saveConclavePlan({
      restaurantId: restaurantId || null,
      eventDate,
      eventTime,
      preDrinksNote: preDrinksNote || null,
      resetRsvps: Boolean(resetRsvps),
      creatorMemberId: creatorMemberId || null,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Save conclave error:", err);
    return NextResponse.json(
      { error: "Failed to schedule Curry Night" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, status } = body as {
      memberId?: string;
      status?: RsvpStatus;
    };

    if (
      !memberId ||
      (status !== "in" && status !== "maybe" && status !== "out")
    ) {
      return NextResponse.json(
        { error: "memberId and valid RSVP status (in/maybe/out) required" },
        { status: 400 }
      );
    }

    await setConclaveRsvp(memberId, status);
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("RSVP error:", err);
    return NextResponse.json(
      { error: "Failed to update RSVP" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    await clearConclavePlan();
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Clear conclave error:", err);
    return NextResponse.json(
      { error: "Failed to clear Curry Night" },
      { status: 500 }
    );
  }
}
