import { NextRequest, NextResponse } from "next/server";
import { getAllKategori, getSemuaKuliner, SortOption } from "@/lib/recommender";

const VALID_SORTS: SortOption[] = ["rating", "ulasan", "harga_asc", "harga_desc"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const onlyCategories = searchParams.get("only_categories") === "1";

  if (onlyCategories) {
    const kategoriTersedia = getAllKategori();
    const totalDataset = kategoriTersedia.reduce((acc, k) => acc + k.jumlah, 0);
    return NextResponse.json({
      total_dataset: totalDataset,
      kategori_tersedia: kategoriTersedia,
    });
  }

  const kategori = searchParams.get("kategori") || "Semua";
  const maxHargaParam = searchParams.get("max_harga");
  const minRatingParam = searchParams.get("min_rating");
  const search = searchParams.get("search") || "";
  const sortParam = searchParams.get("sort") as SortOption | null;

  const maxHarga =
    maxHargaParam !== null && maxHargaParam !== "" && !Number.isNaN(Number(maxHargaParam))
      ? Number(maxHargaParam)
      : 200000;
  const minRating =
    minRatingParam !== null && minRatingParam !== "" && !Number.isNaN(Number(minRatingParam))
      ? Number(minRatingParam)
      : 0;
  const sortBy: SortOption =
    sortParam && VALID_SORTS.includes(sortParam) ? sortParam : "rating";

  const data = getSemuaKuliner({
    kategori,
    maxHarga,
    minRating,
    search,
    sortBy,
  });

  return NextResponse.json({
    mode: "semua",
    kategori,
    max_harga: maxHarga,
    min_rating: minRating,
    search,
    sort: sortBy,
    ...data,
  });
}
