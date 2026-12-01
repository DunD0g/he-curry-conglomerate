import { NextRequest, NextResponse } from "next/server";
import {
  createLoreEntry,
  deleteLoreEntry,
  getBootstrapData,
  updateLoreEntry,
} from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      quote,
      category = "toast",
      triggerTag = "general",
      authorMemberId,
    } = body;

    if (!quote || typeof quote !== "string" || !quote.trim()) {
      return NextResponse.json({ error: "Quote is required" }, { status: 400 });
    }

    await createLoreEntry({
      quote,
      category,
      triggerTag,
      authorMemberId: authorMemberId || null,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Create lore error:", err);
    return NextResponse.json(
      { error: "Failed to inscribe Sacred Text" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, quote, category, triggerTag, enabled } = body;
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const ok = await updateLoreEntry({ id, quote, category, triggerTag, enabled });
    if (!ok) {
      return NextResponse.json({ error: "Lore entry not found" }, { status: 404 });
    }

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Update lore error:", err);
    return NextResponse.json(
      { error: "Failed to update Sacred Text" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    await deleteLoreEntry(id);
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Delete lore error:", err);
    return NextResponse.json(
      { error: "Failed to remove Sacred Text" },
      { status: 500 }
    );
  }
}
