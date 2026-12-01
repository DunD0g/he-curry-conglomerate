import { NextRequest, NextResponse } from "next/server";
import { addPhoto, deletePhoto, getBootstrapData } from "@/db/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: restaurantId } = await context.params;
    const body = await req.json();
    const { memberId, dataUrl, caption, kind = "group" } = body as {
      memberId?: string;
      dataUrl?: string;
      caption?: string;
      kind?: "group" | "food" | "evidence";
    };

    if (!memberId || !dataUrl || !dataUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Valid image upload and memberId are required" },
        { status: 400 }
      );
    }

    // Keep stored images snappy (~800KB base64 cap after client canvas compression)
    if (dataUrl.length > 900_000) {
      return NextResponse.json(
        { error: "Image is too large — please try a smaller photo" },
        { status: 413 }
      );
    }

    const safeKind =
      kind === "food" || kind === "evidence" ? kind : "group";

    await addPhoto({
      restaurantId,
      memberId,
      dataUrl,
      caption: caption || null,
      kind: safeKind,
    });

    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Add photo error:", err);
    return NextResponse.json(
      { error: "Failed to upload photo" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const photoId = searchParams.get("photoId");
    if (!photoId) {
      return NextResponse.json(
        { error: "photoId is required" },
        { status: 400 }
      );
    }
    await deletePhoto(photoId);
    const data = await getBootstrapData();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Delete photo error:", err);
    return NextResponse.json(
      { error: "Failed to delete photo" },
      { status: 500 }
    );
  }
}
