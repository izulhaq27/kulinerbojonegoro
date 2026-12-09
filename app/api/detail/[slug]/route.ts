import { NextRequest, NextResponse } from "next/server";
import { getDetailKuliner } from "@/lib/recommender";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const detail = getDetailKuliner(slug);
  if (!detail) {
    return NextResponse.json({ error: "Lokasi tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json(detail);
}