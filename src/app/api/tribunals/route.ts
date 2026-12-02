import { NextRequest, NextResponse } from "next/server";
import {
  deleteTribunal,
  flagBallotTribunal,
  getBootstrapData,
  voteTribunal,
} from "@/db/store";
import type { TribunalVote } from "@/types";

export const dynamic = "force-dynamic";

// Flag a teammate's ballot for The Curry Tribunal
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ballotId, restaurantId, accusedMemberId, flaggedByMemberId, reason } =
      body as {
        ballotId?: string;
        restaurantId?: string;
        accusedMemberId?: string;
        flaggedByMemberId?: string;
        reason?: string;
      };

    if (
      !ballotId ||
      !restaurantId ||
      !accusedMemberId ||
      !flaggedByMemberId ||
      !reason?.trim()
    ) {
      return NextResponse.json(
        { error: "ballotId, restaurantId, members, and charge reason are required" },
        { status: 400 }
      );
    }

    if (accusedMemberId === flaggedByMemberId) {
      return NextResponse.json(
        { error: "You can't put your own ballot on trial!" },
        { status: 400 }
      );
    }

    await flagBallotTribunal({
      ballotId,
      restaurantId,
      accusedMemberId,
      flaggedByMemberId,
      reason,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Flag tribunal error:", err);
    return NextResponse.json(
      { error: "Failed to summon The Curry Tribunal" },
      { status: 500 }
    );
  }
}

// Jury vote on an active Tribunal (guilty | fair)
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { ballotId, memberId, verdict } = body as {
      ballotId?: string;
      memberId?: string;
      verdict?: TribunalVote;
    };

    if (
      !ballotId ||
      !memberId ||
      (verdict !== "guilty" && verdict !== "fair")
    ) {
      return NextResponse.json(
        { error: "ballotId, memberId, and verdict (guilty/fair) are required" },
        { status: 400 }
      );
    }

    const result = await voteTribunal({ ballotId, memberId, verdict });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Tribunal vote error:", err);
    return NextResponse.json(
      { error: "Failed to record jury vote" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ballotId = searchParams.get("ballotId");
    if (!ballotId) {
      return NextResponse.json(
        { error: "ballotId is required" },
        { status: 400 }
      );
    }
    await deleteTribunal(ballotId);
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Delete tribunal error:", err);
    return NextResponse.json(
      { error: "Failed to dismiss tribunal" },
      { status: 500 }
    );
  }
}
