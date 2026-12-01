import { NextRequest, NextResponse } from "next/server";
import {
  addComment,
  deleteComment,
  getBootstrapData,
  toggleCommentReaction,
} from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: restaurantId } = await context.params;
    const body = await req.json();
    const { memberId, text } = body as { memberId?: string; text?: string };

    if (!memberId || !text || !text.trim()) {
      return NextResponse.json(
        { error: "memberId and text are required" },
        { status: 400 }
      );
    }

    await addComment({ restaurantId, memberId, body: text });
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Add comment error:", err);
    return NextResponse.json(
      { error: "Failed to post Council comment" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { commentId, memberId, emoji } = body as {
      commentId?: string;
      memberId?: string;
      emoji?: string;
    };

    if (!commentId || !memberId || !emoji) {
      return NextResponse.json(
        { error: "commentId, memberId, and emoji are required" },
        { status: 400 }
      );
    }

    await toggleCommentReaction({ commentId, memberId, emoji });
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Toggle reaction error:", err);
    return NextResponse.json(
      { error: "Failed to react to comment" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const commentId = searchParams.get("commentId");
    if (!commentId) {
      return NextResponse.json(
        { error: "commentId is required" },
        { status: 400 }
      );
    }
    await deleteComment(commentId);
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Delete comment error:", err);
    return NextResponse.json(
      { error: "Failed to delete comment" },
      { status: 500 }
    );
  }
}
