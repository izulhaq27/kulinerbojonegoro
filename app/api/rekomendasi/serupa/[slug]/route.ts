import { NextRequest, NextResponse } from "next/server";
import { getRekomendasiSerupa } from "@/lib/recommender";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const topN = Number(searchParams.get("top_n") || 6);

  const hasil = getRekomendasiSerupa(slug, topN);
  if (!hasil) {
    return NextResponse.json({ error: "Lokasi tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ mode: "serupa", ...hasil });
}