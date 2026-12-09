"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  Sparkles,
  Plus,
  SlidersHorizontal,
  ArrowUp,
  ArrowRight,
  ArrowDownRight,
  Star,
  X,
  ExternalLink,
  MapPin,
  Search,
  LayoutGrid,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface KulinerItem {
  slug: string;
  nama_kuliner: string;
  kategori: string;
  harga_representatif: number;
  rating_num: number;
  jumlah_ulasan_num: number;
  alamat: string;
  url_gmaps: string;
  tags: string[];
  similarity_pct?: number;
}

interface MenuItem {
  nama_menu: string;
  harga_idr: number;
}

interface KategoriInfo {
  nama: string;
  jumlah: number;
}

type SortOption = "rating" | "ulasan" | "harga_asc" | "harga_desc";

const API_BASE = "/api";

const HARGA_PRESETS = [
  { label: "Semua", value: 200000 },
  { label: "≤ 15rb", value: 15000 },
  { label: "≤ 25rb", value: 25000 },
  { label: "≤ 50rb", value: 50000 },
  { label: "≤ 100rb", value: 100000 },
];

const RATING_PRESETS = [
  { label: "Semua", value: 0 },
  { label: "3.5+", value: 3.5 },
  { label: "4.0+", value: 4.0 },
  { label: "4.3+", value: 4.3 },
  { label: "4.5+", value: 4.5 },
  { label: "4.7+", value: 4.7 },
];

export default function HomePage() {
  const [queryMenu, setQueryMenu] = useState("");
  const [maxHarga, setMaxHarga] = useState(25000);
  const [minRating, setMinRating] = useState(4.3);
  const [showFilterBox, setShowFilterBox] = useState(false);

  const [mode, setMode] = useState<"preferensi" | "serupa" | "semua">("preferensi");
  const [acuanTempat, setAcuanTempat] = useState<KulinerItem | null>(null);
  const [rekomendasi, setRekomendasi] = useState<KulinerItem[]>([]);
  const [loading, setLoading] = useState(true);

  // State khusus mode "Lihat Semua"
  const [selectedKategori, setSelectedKategori] = useState("Semua");
  const [semuaSearch, setSemuaSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("rating");
  const [kategoriList, setKategoriList] = useState<KategoriInfo[]>([]);
  const [totalDataset, setTotalDataset] = useState(180);
  const [showAllKategoriChips, setShowAllKategoriChips] = useState(false);

  const [selectedDetail, setSelectedDetail] = useState<{
    profil: KulinerItem;
    daftar_menu: MenuItem[];
  } | null>(null);

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(angka);

  const formatHargaLabel = (harga: number) =>
    harga >= 200000 ? "Semua Harga" : `Maks. ${formatRupiah(harga)}`;

  const formatRatingLabel = (rating: number) =>
    rating <= 0 ? "Semua Rating" : `Rating ${rating.toFixed(1)}+`;

  const fetchPreferensi = async (
    e?: React.FormEvent,
    customMenu?: string,
    customMaxHarga?: number,
    customMinRating?: number
  ) => {
    if (e) e.preventDefault();
    const activeMenu = customMenu ?? queryMenu;
    const activeMaxHarga = customMaxHarga ?? maxHarga;
    const activeMinRating = customMinRating ?? minRating;
    setLoading(true);
    setMode("preferensi");
    setAcuanTempat(null);
    document.getElementById("hasil-section")?.scrollIntoView({ behavior: "smooth" });
    try {
      const params = new URLSearchParams({
        menu: activeMenu || "kuliner bojonegoro",
        max_harga: activeMaxHarga.toString(),
        min_rating: activeMinRating.toString(),
        top_n: "6",
      });
      const res = await fetch(`${API_BASE}/rekomendasi/preferensi?${params}`);
      const data = await res.json();
      setRekomendasi(data.rekomendasi || []);
    } catch (err) {
      console.error("Gagal mengambil rekomendasi:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSerupa = async (slug: string) => {
    setLoading(true);
    setMode("serupa");
    try {
      const res = await fetch(`${API_BASE}/rekomendasi/serupa/${slug}?top_n=6`);
      const data = await res.json();
      setAcuanTempat(data.acuan);
      setRekomendasi(data.rekomendasi || []);
      document.getElementById("hasil-section")?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      console.error("Gagal mengambil tempat serupa:", err);
    } finally {
      setLoading(false);
    }
  };

  const openLihatSemua = (kategori = "Semua", search = "") => {
    setSelectedKategori(kategori);
    setSemuaSearch(search);
    setAcuanTempat(null);
    setMode("semua");
    document.getElementById("hasil-section")?.scrollIntoView({ behavior: "smooth" });
  };

  const openDetailMenu = async (slug: string) => {
    try {
      const res = await fetch(`${API_BASE}/detail/${slug}`);
      const data = await res.json();
      setSelectedDetail(data);
    } catch (err) {
      console.error("Gagal mengambil detail menu:", err);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      menu: "kuliner bojonegoro",
      max_harga: "25000",
      min_rating: "4.3",
      top_n: "6",
    });

    fetch(`${API_BASE}/rekomendasi/preferensi?${params}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        setRekomendasi(data.rekomendasi || []);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          console.error("Gagal mengambil rekomendasi:", err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    fetch(`${API_BASE}/kuliner?only_categories=1`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.kategori_tersedia)) {
          setKategoriList(data.kategori_tersedia);
        }
        if (typeof data.total_dataset === "number") {
          setTotalDataset(data.total_dataset);
        }
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          console.error("Gagal memuat daftar kategori:", err);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (mode !== "semua") return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          kategori: selectedKategori,
          max_harga: maxHarga.toString(),
          min_rating: minRating.toString(),
          search: semuaSearch,
          sort: sortBy,
        });
        const res = await fetch(`${API_BASE}/kuliner?${params}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        setRekomendasi(data.hasil || []);
        if (Array.isArray(data.kategori_tersedia)) {
          setKategoriList(data.kategori_tersedia);
        }
        if (typeof data.total_dataset === "number") {
          setTotalDataset(data.total_dataset);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Gagal mengambil semua kuliner:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mode, selectedKategori, maxHarga, minRating, semuaSearch, sortBy]);

  // Kategori chip yang ditampilkan ketika collapsed: top 7 + kategori terpilih jika di luar top 7
  const visibleKategoriChips = (() => {
    if (showAllKategoriChips) return kategoriList;
    const topChips = kategoriList.slice(0, 7);
    if (
      selectedKategori !== "Semua" &&
      !topChips.some((k) => k.nama === selectedKategori)
    ) {
      const selectedObj = kategoriList.find((k) => k.nama === selectedKategori);
      if (selectedObj) return [...topChips, selectedObj];
    }
    return topChips;
  })();

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* 1. TOP NAVBAR */}
      <header className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs font-medium">
        <div className="flex items-center gap-2.5">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="2.2">
            <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
          </svg>
          <span className="text-neutral-400">/</span>
          <span className="font-semibold tracking-tight">kuliner@bojonegoro.ai</span>
        </div>

        <nav className="hidden md:flex items-center gap-4 text-neutral-600">
          <a href="#hasil-section" onClick={() => fetchPreferensi()} className="hover:text-black transition">
            Rekomendasi
          </a>
          <span className="text-neutral-300">.</span>
          <button
            type="button"
            onClick={() => openLihatSemua("Semua")}
            className="hover:text-black transition"
          >
            Semua Lokasi
          </button>
          <span className="text-neutral-300">.</span>
          <a href="#kategori-strip" className="hover:text-black transition">Kategori</a>
        </nav>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline text-neutral-500">{totalDataset} Lokasi</span>
          <button
            type="button"
            onClick={() => openLihatSemua("Semua")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-900 text-xs font-semibold hover:bg-neutral-900 hover:text-white transition"
          >
            Jelajahi <ArrowDownRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 2. ASYMMETRIC SPLIT HERO SECTION */}
      <section className="max-w-6xl mx-auto px-6 pt-8 pb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <h1 className="text-5xl sm:text-6xl md:text-[68px] font-semibold tracking-[-0.03em] leading-[1.03] text-[#111111]">
            Cari
            <br />
            Kuliner
            <br />
            Bojonegoro
          </h1>

          <div className="flex items-center gap-6 md:pb-2">
            <span className="text-3xl font-light text-neutral-400 select-none">/</span>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-[190px]">
              Rekomendasi Cerdas Menu, Harga &amp; Rating
            </p>
            <a
              href="#search-banner"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800 transition shrink-0"
            >
              Mulai Cari <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 3. FEATURED FLAT-VECTOR BANNER & FLOATING INTERACTIVE SEARCH CARD */}
      <section id="search-banner" className="max-w-6xl mx-auto px-6">
        <div className="relative rounded-[28px] bg-[#F3F2EE] overflow-hidden px-4 sm:px-10 py-14 sm:py-20 min-h-[340px] sm:min-h-[382px] flex flex-col justify-center border border-neutral-200/70">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <Image
              src="/Ilustrasi%20vektor%20datar%20kuliner%20Bojonegoro%20dengan%20warna%20blok%20cerah.svg"
              alt="Ilustrasi vektor datar kuliner Bojonegoro dengan warna blok cerah"
              fill
              unoptimized
              priority
              className="object-contain object-top sm:object-cover sm:object-center"
            />
            <div className="absolute inset-0 bg-black/10" />
          </div>

          <form
            onSubmit={(e) => fetchPreferensi(e)}
            className="relative z-10 w-full max-w-2xl mx-auto bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.16)] border border-neutral-100"
          >
            <div className="flex items-center gap-3 pb-4 border-b border-neutral-100">
              <Sparkles className="w-4 h-4 text-neutral-800 shrink-0" />
              <input
                type="text"
                value={queryMenu}
                onChange={(e) => setQueryMenu(e.target.value)}
                placeholder="Ketik kategori atau menu (misal: kopi, ayam geprek, ikan bakar)..."
                className="w-full text-sm sm:text-base font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
            </div>

            {showFilterBox && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 px-3 my-3 bg-neutral-50 rounded-2xl border border-neutral-200/70 text-xs">
                <div>
                  <div className="flex justify-between font-semibold mb-1.5">
                    <span>Batas Maksimal Harga</span>
                    <span>{formatHargaLabel(maxHarga)}</span>
                  </div>
                  <input
                    type="range"
                    min={10000}
                    max={200000}
                    step={5000}
                    value={maxHarga}
                    onChange={(e) => setMaxHarga(Number(e.target.value))}
                    className="w-full accent-[#111111]"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-semibold mb-1.5">
                    <span>Minimal Rating Google Maps</span>
                    <span>{minRating <= 0 ? "Semua Rating" : `★ ${minRating.toFixed(1)}+`}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4.9}
                    step={0.1}
                    value={minRating}
                    onChange={(e) => setMinRating(Number(e.target.value))}
                    className="w-full accent-[#111111]"
                  />
                </div>
              </div>
            )}

            <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowFilterBox(!showFilterBox)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neutral-200 hover:border-neutral-900 font-medium transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Filter Harga &amp; Rating
                </button>

                <span className="px-3 py-1.5 rounded-full bg-neutral-100 text-neutral-700 font-medium">
                  {formatHargaLabel(maxHarga)}
                </span>
                <span className="px-3 py-1.5 rounded-full bg-neutral-100 text-neutral-700 font-medium">
                  {formatRatingLabel(minRating)}
                </span>
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setShowFilterBox(!showFilterBox)}
                  title="Atur Parameter"
                  className="p-2 rounded-xl text-neutral-500 hover:text-black hover:bg-neutral-100 transition"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  title="Hitung Cosine Similarity"
                  className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center hover:bg-neutral-800 transition disabled:opacity-50"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>

          <p className="relative z-10 text-center text-[11px] sm:text-xs text-neutral-800 mt-5 bg-white/90 backdrop-blur-sm shadow-sm inline-block mx-auto px-4 py-1.5 rounded-full">
            Ingin melihat seluruh tempat per kategori? Klik{" "}
            <button
              type="button"
              onClick={() => openLihatSemua("Semua")}
              className="font-semibold underline hover:text-black"
            >
              Lihat Semua Kategori
            </button>{" "}
            atau pilih kategori di bawah.
          </p>
        </div>
      </section>

      {/* 4. BOTTOM MONOCHROME CATEGORY STRIP */}
      <section
        id="kategori-strip"
        className="max-w-6xl mx-auto px-6 py-10 flex flex-wrap items-center justify-between gap-4 sm:gap-6 text-sm sm:text-base font-bold tracking-tight text-[#111111]"
      >
        <button
          type="button"
          onClick={() => openLihatSemua("Kedai Kopi")}
          className="hover:opacity-60 transition"
        >
          Kedai / Warung Kopi
        </button>
        <button
          type="button"
          onClick={() => openLihatSemua("Kafe")}
          className="hover:opacity-60 transition"
        >
          Kafe
        </button>
        <button
          type="button"
          onClick={() => openLihatSemua("Restoran Seafood")}
          className="hover:opacity-60 transition"
        >
          Restoran Seafood
        </button>
        <button
          type="button"
          onClick={() => openLihatSemua("Restoran Jawa")}
          className="hover:opacity-60 transition"
        >
          Restoran Jawa
        </button>
        <button
          type="button"
          onClick={() => openLihatSemua("Rumah Makan")}
          className="hover:opacity-60 transition"
        >
          Rumah Makan
        </button>
        <button
          type="button"
          onClick={() => openLihatSemua("Semua")}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 transition"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Lihat Semua ({totalDataset})
        </button>
      </section>

      {/* 5. RECOMMENDATION & BROWSE ALL RESULTS SECTION */}
      <section id="hasil-section" className="max-w-6xl mx-auto px-6 pt-4 pb-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {mode === "preferensi"
                ? "Top Rekomendasi Cosine Similarity"
                : mode === "serupa"
                ? `Tempat Paling Mirip dengan "${acuanTempat?.nama_kuliner}"`
                : selectedKategori === "Semua"
                ? "Semua Kuliner Bojonegoro"
                : `Semua Kategori: ${selectedKategori}`}
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              {mode === "preferensi"
                ? `Menampilkan ${rekomendasi.length} tempat terbaik di Bojonegoro berdasarkan kecocokan menu, harga & rating`
                : mode === "serupa"
                ? `Dihitung menggunakan vektor TF-IDF Kategori Menu & MinMaxScaler Harga/Rating`
                : `Menampilkan ${rekomendasi.length} dari ${totalDataset} lokasi • ${formatHargaLabel(maxHarga)} • ${formatRatingLabel(minRating)}`}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center p-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-medium self-start">
            <button
              type="button"
              onClick={() => fetchPreferensi()}
              className={`px-4 py-1.5 rounded-full transition ${
                mode === "preferensi"
                  ? "bg-[#111111] text-white"
                  : "text-neutral-600 hover:text-black"
              }`}
            >
              Preferensi Menu
            </button>
            <button
              type="button"
              onClick={() => {
                if (acuanTempat) fetchSerupa(acuanTempat.slug);
                else if (rekomendasi[0]) fetchSerupa(rekomendasi[0].slug);
              }}
              className={`px-4 py-1.5 rounded-full transition ${
                mode === "serupa"
                  ? "bg-[#111111] text-white"
                  : "text-neutral-600 hover:text-black"
              }`}
            >
              Mirip Tempat Acuan
            </button>
            <button
              type="button"
              onClick={() => openLihatSemua(selectedKategori)}
              className={`px-4 py-1.5 rounded-full transition inline-flex items-center gap-1.5 ${
                mode === "semua"
                  ? "bg-[#111111] text-white"
                  : "text-neutral-600 hover:text-black"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Lihat Semua
            </button>
          </div>
        </div>

        {/* FILTER PANEL KHUSUS MODE LIHAT SEMUA */}
        {mode === "semua" && (
          <div className="bg-[#F7F7F5] rounded-[24px] border border-neutral-200 p-4 sm:p-6 mb-8 space-y-5">
            {/* Baris 1: Dropdown Semua Kategori, Input Pencarian, Urutkan */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-neutral-500 mb-1.5">
                  Kategori ({kategoriList.length} tersedia)
                </label>
                <select
                  value={selectedKategori}
                  onChange={(e) => setSelectedKategori(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:border-neutral-900"
                >
                  <option value="Semua">Semua Kategori ({totalDataset})</option>
                  {kategoriList.map((kat) => (
                    <option key={kat.nama} value={kat.nama}>
                      {kat.nama} ({kat.jumlah})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-5">
                <label className="block text-[11px] font-semibold text-neutral-500 mb-1.5">
                  Cari Nama Tempat / Menu / Area
                </label>
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={semuaSearch}
                    onChange={(e) => setSemuaSearch(e.target.value)}
                    placeholder="Contoh: warung kopi, geprek, jalan veteran..."
                    className="w-full h-10 pl-9 pr-8 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                  />
                  {semuaSearch && (
                    <button
                      type="button"
                      onClick={() => setSemuaSearch("")}
                      title="Hapus pencarian"
                      className="absolute right-2.5 p-1 rounded-full text-neutral-400 hover:text-black hover:bg-neutral-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-neutral-500 mb-1.5">
                  Urutkan Hasil
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:border-neutral-900"
                >
                  <option value="rating">Rating Tertinggi</option>
                  <option value="ulasan">Ulasan Terbanyak</option>
                  <option value="harga_asc">Harga Termurah</option>
                  <option value="harga_desc">Harga Termahal</option>
                </select>
              </div>
            </div>

            {/* Baris 2: Quick Pills Semua Kategori */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedKategori("Semua")}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${
                    selectedKategori === "Semua"
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900"
                  }`}
                >
                  Semua ({totalDataset})
                </button>
                {visibleKategoriChips.map((kat) => (
                  <button
                    key={kat.nama}
                    type="button"
                    onClick={() => setSelectedKategori(kat.nama)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${
                      selectedKategori === kat.nama
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900"
                    }`}
                  >
                    {kat.nama} ({kat.jumlah})
                  </button>
                ))}
                {kategoriList.length > 7 && (
                  <button
                    type="button"
                    onClick={() => setShowAllKategoriChips(!showAllKategoriChips)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-neutral-700 hover:text-black bg-neutral-200/70 hover:bg-neutral-200 transition"
                  >
                    {showAllKategoriChips ? (
                      <>
                        Ringkas Kategori <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        Semua {kategoriList.length} Kategori <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Baris 3: Filter Harga & Rating */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-neutral-200/80">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span>Batas Maksimal Harga</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-neutral-200">
                    {formatHargaLabel(maxHarga)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {HARGA_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setMaxHarga(preset.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition border ${
                        maxHarga === preset.value
                          ? "bg-[#111111] text-white border-[#111111]"
                          : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-900"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={10000}
                  max={200000}
                  step={5000}
                  value={maxHarga}
                  onChange={(e) => setMaxHarga(Number(e.target.value))}
                  className="w-full accent-[#111111]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span>Minimal Rating Google Maps</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-neutral-200">
                    {minRating <= 0 ? "Semua Rating" : `★ ${minRating.toFixed(1)}+`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {RATING_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setMinRating(preset.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition border ${
                        Math.abs(minRating - preset.value) < 0.05
                          ? "bg-[#111111] text-white border-[#111111]"
                          : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-900"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={4.9}
                  step={0.1}
                  value={minRating}
                  onChange={(e) => setMinRating(Number(e.target.value))}
                  className="w-full accent-[#111111]"
                />
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-56 rounded-[20px] bg-neutral-100 animate-pulse" />
            ))}
          </div>
        ) : rekomendasi.length === 0 ? (
          <div className="text-center py-16 px-4 border border-dashed border-neutral-300 rounded-3xl">
            <p className="text-sm font-medium text-neutral-700">
              {mode === "semua"
                ? `Tidak ada tempat kuliner pada kategori "${selectedKategori}" yang memenuhi batas harga dan rating tersebut.`
                : `Tidak ditemukan tempat untuk "${queryMenu}" dengan batas ${formatHargaLabel(maxHarga)} & ${formatRatingLabel(minRating)}.`}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (mode === "semua") {
                    setMaxHarga(200000);
                    setMinRating(0);
                    setSemuaSearch("");
                  } else {
                    setMaxHarga(200000);
                    setMinRating(0);
                    fetchPreferensi(undefined, queryMenu, 200000, 0);
                  }
                }}
                className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800 transition"
              >
                Tampilkan Semua Harga &amp; Rating
              </button>
              {mode === "semua" && selectedKategori !== "Semua" ? (
                <button
                  type="button"
                  onClick={() => setSelectedKategori("Semua")}
                  className="px-4 py-2 rounded-full border border-neutral-900 text-xs font-medium hover:bg-neutral-100 transition"
                >
                  Lihat Semua Kategori
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openLihatSemua("Semua")}
                  className="px-4 py-2 rounded-full border border-neutral-900 text-xs font-medium hover:bg-neutral-100 transition"
                >
                  Jelajahi Semua Kategori
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {rekomendasi.map((item) => (
                <article
                  key={item.slug}
                  className="flex flex-col justify-between bg-white rounded-[20px] border border-neutral-200 p-5 hover:border-neutral-900 transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[11px] font-medium text-neutral-500 truncate">
                        {item.kategori}
                      </span>
                      {item.similarity_pct !== undefined && (
                        <span className="px-2.5 py-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold shrink-0">
                          {item.similarity_pct}% Similarity
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#111111] leading-snug mb-2">
                      {item.nama_kuliner}
                    </h3>

                    <div className="flex items-center gap-2 text-xs font-medium text-neutral-700 mb-3">
                      <span className="inline-flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-black text-black" />
                        {item.rating_num.toFixed(1)} ({item.jumlah_ulasan_num.toLocaleString("id-ID")})
                      </span>
                      <span className="text-neutral-300">•</span>
                      <span>{formatRupiah(item.harga_representatif)}</span>
                    </div>

                    {mode === "semua" && item.alamat && (
                      <p className="text-[11px] text-neutral-500 flex items-center gap-1 mb-3 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.alamat}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 mb-5">
                      {item.tags.map((tag, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[11px]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => fetchSerupa(item.slug)}
                      className="text-xs font-medium text-neutral-600 hover:text-black underline underline-offset-4 transition"
                    >
                      Cari Serupa
                    </button>
                    <button
                      type="button"
                      onClick={() => openDetailMenu(item.slug)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800 transition"
                    >
                      Lihat Menu <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {mode === "preferensi" && (
              <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-[20px] bg-[#F7F7F5] border border-neutral-200">
                <div>
                  <p className="text-sm font-bold text-[#111111]">
                    Ingin melihat seluruh tempat di kategori tertentu?
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Jelajahi semua {totalDataset} lokasi kuliner per kategori (seperti Kedai Kopi, Kafe, Restoran Seafood, dll.) dengan filter harga dan rating.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openLihatSemua("Semua")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 transition shrink-0"
                >
                  Lihat Semua Kategori <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* MODAL DETAIL MENU & LOKASI GOOGLE MAPS */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-100">
              <div>
                <span className="text-xs font-medium text-neutral-500">
                  {selectedDetail.profil.kategori}
                </span>
                <h3 className="text-lg font-bold mt-0.5">
                  {selectedDetail.profil.nama_kuliner}
                </h3>
                <p className="text-xs text-neutral-500 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {selectedDetail.profil.alamat}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="p-1.5 rounded-full hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 overflow-y-auto flex-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-3">
                Daftar Menu &amp; Harga ({selectedDetail.daftar_menu.length} item)
              </h4>
              {selectedDetail.daftar_menu.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Data rincian menu satuan belum tersedia untuk lokasi ini. Estimasi harga rata-rata:{" "}
                  <strong className="text-black">
                    {formatRupiah(selectedDetail.profil.harga_representatif)}
                  </strong>
                  .
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {selectedDetail.daftar_menu.map((m, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-800">{m.nama_menu}</span>
                      <span className="font-semibold text-black">{formatRupiah(m.harga_idr)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-neutral-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const slug = selectedDetail.profil.slug;
                  setSelectedDetail(null);
                  fetchSerupa(slug);
                }}
                className="px-4 py-2 rounded-full border border-neutral-900 text-xs font-semibold hover:bg-neutral-100 transition"
              >
                Cari Tempat Serupa
              </button>
              <a
                href={selectedDetail.profil.url_gmaps}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 transition"
              >
                Buka di Google Maps <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
