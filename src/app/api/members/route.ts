import { NextRequest, NextResponse } from "next/server";
import {
  getBootstrapData,
  updateMemberProfile,
  verifyMemberPin,
} from "@/db/store";

export const dynamic = "force-dynamic";

// Verify PIN when switching to a PIN-locked Council seat
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, pin } = body as { memberId?: string; pin?: string };
    if (!memberId || typeof pin !== "string") {
      return NextResponse.json(
        { error: "memberId and pin are required" },
        { status: 400 }
      );
    }
    const valid = await verifyMemberPin(memberId, pin);
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: "Invalid Council PIN" },
        { status: 401 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PIN verify error:", err);
    return NextResponse.json(
      { error: "Failed to verify Council PIN" },
      { status: 500 }
    );
  }
}

// Update nickname, emoji, or optional 4-digit PIN
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, nickname, avatarEmoji, pin, currentPin } = body as {
      memberId?: string;
      nickname?: string;
      avatarEmoji?: string;
      pin?: string | null;
      currentPin?: string;
    };

    if (!memberId) {
      return NextResponse.json(
        { error: "memberId is required" },
        { status: 400 }
      );
    }

    if (pin !== undefined && pin !== null && !/^\d{4}$/.test(pin)) {
      return NextResponse.json(
        { error: "PIN must be exactly 4 digits" },
        { status: 400 }
      );
    }

    const result = await updateMemberProfile({
      memberId,
      nickname,
      avatarEmoji,
      pin,
      currentPin,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Member update error:", err);
    return NextResponse.json(
      { error: "Failed to update Council member" },
      { status: 500 }
    );
  }
}
