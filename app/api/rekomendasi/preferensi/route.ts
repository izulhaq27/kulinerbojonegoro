import { NextRequest, NextResponse } from "next/server";
import { getRekomendasiPreferensi } from "@/lib/recommender";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const menu = searchParams.get("menu") || "kopi ayam geprek";
  const maxHarga = Number(searchParams.get("max_harga") || 25000);
  const minRating = Number(searchParams.get("min_rating") || 4.3);
  const topN = Number(searchParams.get("top_n") || 6);

  const rekomendasi = getRekomendasiPreferensi(menu, maxHarga, minRating, topN);
  return NextResponse.json({ mode: "preferensi", query: menu, rekomendasi });
}