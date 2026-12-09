import modelData from "@/data/model_kuliner_web.json";
import menuData from "@/data/menu_kuliner_web.json";

export interface KulinerItem {
  slug: string;
  nama_kuliner: string;
  kategori: string;
  kategori_menu_tags: string;
  harga_representatif: number;
  segmen_harga: string;
  rating_num: number;
  jumlah_ulasan_num: number;
  alamat: string;
  url_gmaps: string;
  tags: string[];
  similarity_pct?: number;
}

interface ModelBundle {
  meta: {
    bobot_teks: number;
    bobot_numerik: number;
    scaler_min: number[];
    scaler_max: number[];
    num_tfidf_features: number;
  };
  vocab: Record<string, number>;
  idf: number[];
  sparse_vectors: Record<string, number>[];
  cosine_sim: number[][];
  kuliner: KulinerItem[];
}

interface SearchableEntry {
  namaLower: string;
  kategoriLower: string;
  tagsLower: string;
  menuItemsLower: string[];
  menuJoinedLower: string;
  allTextLower: string;
  allTextCompact: string;
}

const bundle = modelData as unknown as ModelBundle;
const menusBySlug = menuData as Record<string, { nama_menu: string; harga_idr: number }[]>;

const QUERY_SYNONYMS: Record<string, string[]> = {
  "warung kopi": ["kedai kopi", "warkop", "kopi"],
  warkop: ["kedai kopi", "warung kopi", "kopi"],
  nasgor: ["nasi goreng"],
  penyetan: ["penyet", "lalapan"],
  bakery: ["toko roti", "roti", "cake"],
  "rumah makan jawa": ["restoran jawa", "rumah makan"],
  "rumah makan": ["rumah makan", "restoran indonesia", "restoran jawa"],
  "kafe & roti": ["kafe", "toko roti", "roti"],
  mi: ["mie"],
  mie: ["mi"],
};

const searchableIndex: SearchableEntry[] = bundle.kuliner.map((item) => {
  const namaLower = item.nama_kuliner.toLowerCase();
  const kategoriLower = item.kategori.toLowerCase();
  const tagsLower = item.tags.join(" ").toLowerCase();
  const menuItemsLower = (menusBySlug[item.slug] || []).map((m) => m.nama_menu.toLowerCase());
  const menuJoinedLower = menuItemsLower.join(" ");
  const katTagsSpaced = item.kategori_menu_tags.replace(/_/g, " ").toLowerCase();
  const allTextLower = `${namaLower} ${kategoriLower} ${tagsLower} ${menuJoinedLower} ${katTagsSpaced}`;
  const allTextCompact = `${namaLower} ${kategoriLower} ${tagsLower} ${menuJoinedLower}`.replace(/[^a-z0-9]/g, "");

  return {
    namaLower,
    kategoriLower,
    tagsLower,
    menuItemsLower,
    menuJoinedLower,
    allTextLower,
    allTextCompact,
  };
});

function tokenizeNgrams(text: string): string[] {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9_\s]/g, " ").trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  const tokens: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    tokens.push(`${words[i]} ${words[i + 1]}`);
    tokens.push(`${words[i]}${words[i + 1]}`);
  }
  return tokens;
}

function buildTextQueryVector(queryText: string): Record<number, number> {
  const { vocab, idf, meta } = bundle;
  const tokens = tokenizeNgrams(queryText);

  const tf: Record<number, number> = {};
  for (const tok of tokens) {
    if (tok in vocab) {
      const idx = vocab[tok];
      tf[idx] = (tf[idx] || 0) + 1;
    }
  }

  const tfidfWeighted: Record<number, number> = {};
  let normSq = 0;
  for (const [idxStr, count] of Object.entries(tf)) {
    const idx = Number(idxStr);
    const val = count * idf[idx];
    tfidfWeighted[idx] = val;
    normSq += val * val;
  }

  if (normSq === 0) return {};

  const l2Norm = Math.sqrt(normSq);
  const finalVec: Record<number, number> = {};
  for (const [idxStr, val] of Object.entries(tfidfWeighted)) {
    const idx = Number(idxStr);
    finalVec[idx] = (val / l2Norm) * meta.bobot_teks;
  }

  return finalVec;
}

function buildBrowseQueryVector(maxHarga: number, minRating: number): Record<number, number> {
  const { vocab, idf, meta } = bundle;
  const segmenH =
    maxHarga <= 15000
      ? "segmen_harga_terjangkau"
      : maxHarga <= 30000
      ? "segmen_harga_menengah"
      : "segmen_harga_premium";
  const segmenR =
    minRating >= 4.6
      ? "segmen_rating_sangat_tinggi"
      : minRating >= 4.2
      ? "segmen_rating_tinggi"
      : "segmen_rating_cukup";

  const tokens = tokenizeNgrams(`${segmenH} ${segmenR}`);
  const tf: Record<number, number> = {};
  for (const tok of tokens) {
    if (tok in vocab) {
      const idx = vocab[tok];
      tf[idx] = (tf[idx] || 0) + 1;
    }
  }

  const tfidfWeighted: Record<number, number> = {};
  let normSq = 0;
  for (const [idxStr, count] of Object.entries(tf)) {
    const idx = Number(idxStr);
    const val = count * idf[idx];
    tfidfWeighted[idx] = val;
    normSq += val * val;
  }

  const l2Norm = Math.sqrt(normSq) || 1;
  const finalVec: Record<number, number> = {};
  for (const [idxStr, val] of Object.entries(tfidfWeighted)) {
    const idx = Number(idxStr);
    finalVec[idx] = (val / l2Norm) * meta.bobot_teks;
  }

  const offset = meta.num_tfidf_features;
  const scaledHarga =
    (maxHarga - meta.scaler_min[0]) / ((meta.scaler_max[0] - meta.scaler_min[0]) || 1);
  const scaledRating =
    (minRating - meta.scaler_min[1]) / ((meta.scaler_max[1] - meta.scaler_min[1]) || 1);

  finalVec[offset] = Math.max(0, Math.min(1, scaledHarga)) * meta.bobot_numerik;
  finalVec[offset + 1] = Math.max(0, Math.min(1, scaledRating)) * meta.bobot_numerik;
  return finalVec;
}

function computeCosineTextOnly(
  vecA: Record<number, number>,
  vecB: Record<string, number>,
  numTfidfFeatures: number
): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const val of Object.values(vecA)) normA += val * val;
  for (const [idxStr, valB] of Object.entries(vecB)) {
    const idx = Number(idxStr);
    if (idx >= numTfidfFeatures) continue;
    normB += valB * valB;
    const valA = vecA[idx];
    if (valA !== undefined) {
      dot += valA * valB;
    }
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function computeCosineFull(vecA: Record<number, number>, vecB: Record<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const val of Object.values(vecA)) normA += val * val;
  for (const [idxStr, valB] of Object.entries(vecB)) {
    normB += valB * valB;
    const valA = vecA[Number(idxStr)];
    if (valA !== undefined) {
      dot += valA * valB;
    }
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textMatchesTerm(text: string, term: string): boolean {
  const cleanTerm = term.trim().toLowerCase();
  if (!cleanTerm) return false;

  if (cleanTerm.length <= 3) {
    const boundaryRe = new RegExp(`\\b${escapeRegex(cleanTerm)}\\b`, "i");
    return boundaryRe.test(text);
  }

  if (text.includes(cleanTerm)) return true;
  const compactTerm = cleanTerm.replace(/[^a-z0-9]/g, "");
  if (compactTerm.length >= 5) {
    return text.replace(/[^a-z0-9]/g, "").includes(compactTerm);
  }
  return false;
}

function wordMatchesEntry(word: string, entry: SearchableEntry): boolean {
  const candidates = [word, ...(QUERY_SYNONYMS[word] || [])];
  for (const cand of candidates) {
    if (textMatchesTerm(entry.allTextLower, cand)) {
      return true;
    }
    const compact = cand.replace(/[^a-z0-9]/g, "");
    if (compact.length >= 4 && entry.allTextCompact.includes(compact)) {
      return true;
    }
  }
  return false;
}

function evaluateLexicalRelevance(query: string, entry: SearchableEntry) {
  const cleaned = query.toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim().replace(/\s+/g, " ");
  const words = cleaned.split(" ").filter((w) => w.length >= 2);
  if (words.length === 0) {
    return { matched: false, allWordsMatched: false, phraseMatched: false, lexicalScore: 0 };
  }

  const phrases = [cleaned, ...(QUERY_SYNONYMS[cleaned] || [])];
  let phraseInNama = false;
  let phraseInKategori = false;
  let phraseInMenu = false;
  let phraseInTags = false;
  let menuMatchCount = 0;

  for (const phrase of phrases) {
    if (textMatchesTerm(entry.namaLower, phrase)) {
      phraseInNama = true;
    }
    if (textMatchesTerm(entry.kategoriLower, phrase)) {
      phraseInKategori = true;
    }
    if (textMatchesTerm(entry.tagsLower, phrase)) {
      phraseInTags = true;
    }
    for (const menuName of entry.menuItemsLower) {
      if (textMatchesTerm(menuName, phrase)) {
        phraseInMenu = true;
        menuMatchCount++;
      }
    }
  }

  let matchedWords = 0;
  let matchedWordsInNamaOrKat = 0;
  let matchedWordsInMenu = 0;

  for (const word of words) {
    if (wordMatchesEntry(word, entry)) {
      matchedWords++;
    }
    const candidates = [word, ...(QUERY_SYNONYMS[word] || [])];
    if (
      candidates.some(
        (c) => textMatchesTerm(entry.namaLower, c) || textMatchesTerm(entry.kategoriLower, c)
      )
    ) {
      matchedWordsInNamaOrKat++;
    }
    if (candidates.some((c) => textMatchesTerm(entry.menuJoinedLower, c))) {
      matchedWordsInMenu++;
    }
  }

  const wordCoverage = matchedWords / words.length;
  const allWordsMatched = matchedWords === words.length;
  const phraseMatched = phraseInNama || phraseInKategori || phraseInMenu || phraseInTags;

  let lexicalScore = 0;
  if (phraseInNama) lexicalScore += 0.38;
  if (phraseInKategori) lexicalScore += 0.28;
  if (phraseInMenu) lexicalScore += 0.25 + Math.min(0.1, menuMatchCount * 0.02);
  if (phraseInTags) lexicalScore += 0.14;

  lexicalScore += wordCoverage * 0.3;
  lexicalScore += (matchedWordsInNamaOrKat / words.length) * 0.14;
  lexicalScore += (matchedWordsInMenu / words.length) * 0.12;

  return {
    matched: matchedWords > 0 || phraseMatched,
    allWordsMatched: allWordsMatched || phraseMatched,
    phraseMatched,
    lexicalScore: Math.min(1, lexicalScore),
  };
}

export function getRekomendasiPreferensi(
  menuQuery: string,
  maxHarga: number,
  minRating: number,
  topN = 6
): KulinerItem[] {
  const trimmedQuery = menuQuery.trim().toLowerCase();
  const isGenericBrowse = !trimmedQuery || trimmedQuery === "kuliner bojonegoro";

  if (isGenericBrowse) {
    const browseVec = buildBrowseQueryVector(maxHarga, minRating);
    return bundle.kuliner
      .map((item, idx) => ({
        item,
        sim: computeCosineFull(browseVec, bundle.sparse_vectors[idx]),
      }))
      .filter(
        ({ item }) =>
          item.harga_representatif <= maxHarga && item.rating_num >= minRating
      )
      .sort((a, b) => b.sim - a.sim || b.item.rating_num - a.item.rating_num)
      .slice(0, topN)
      .map(({ item, sim }) => ({
        ...item,
        similarity_pct: Number((sim * 100).toFixed(1)),
      }));
  }

  // Perluas query dengan sinonim jika ada agar vektor TF-IDF ikut menangkap padanan istilah
  const synonymExpansion = QUERY_SYNONYMS[trimmedQuery]?.join(" ") || "";
  const queryVec = buildTextQueryVector(`${trimmedQuery} ${synonymExpansion}`);

  const candidates = bundle.kuliner
    .map((item, idx) => {
      if (item.harga_representatif > maxHarga || item.rating_num < minRating) {
        return null;
      }

      const entry = searchableIndex[idx];
      const textCosine = computeCosineTextOnly(
        queryVec,
        bundle.sparse_vectors[idx],
        bundle.meta.num_tfidf_features
      );
      const lex = evaluateLexicalRelevance(trimmedQuery, entry);

      // Tolak tempat yang sama sekali tidak cocok dengan kata kunci makanan yang dicari
      if (!lex.matched && textCosine <= 0.02) {
        return null;
      }

      // Bonus kecil berdasarkan kualitas rating & kedekatan harga agar tetap mempertimbangkan preferensi numerik
      const ratingNorm = Math.max(0, Math.min(1, (item.rating_num - 3) / 2));
      const combinedScore = Math.min(
        0.999,
        lex.lexicalScore * 0.65 + textCosine * 0.3 + ratingNorm * 0.05
      );

      return {
        item,
        lex,
        combinedScore,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return candidates
    .sort((a, b) => {
      if (a.lex.phraseMatched !== b.lex.phraseMatched) {
        return a.lex.phraseMatched ? -1 : 1;
      }
      if (a.lex.allWordsMatched !== b.lex.allWordsMatched) {
        return a.lex.allWordsMatched ? -1 : 1;
      }
      return (
        b.combinedScore - a.combinedScore ||
        b.item.rating_num - a.item.rating_num ||
        b.item.jumlah_ulasan_num - a.item.jumlah_ulasan_num
      );
    })
    .slice(0, topN)
    .map(({ item, combinedScore }) => ({
      ...item,
      similarity_pct: Number((combinedScore * 100).toFixed(1)),
    }));
}

export function getRekomendasiSerupa(slug: string, topN = 6) {
  const idx = bundle.kuliner.findIndex((k) => k.slug === slug);
  if (idx === -1) return null;

  const simRow = bundle.cosine_sim[idx];
  const ranked = simRow
    .map((score, i) => ({ index: i, score }))
    .filter((entry) => entry.index !== idx)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
    .map((entry) => ({
      ...bundle.kuliner[entry.index],
      similarity_pct: Number((entry.score * 100).toFixed(1)),
    }));

  return {
    acuan: { ...bundle.kuliner[idx], similarity_pct: 100 },
    rekomendasi: ranked,
  };
}

export function getDetailKuliner(slug: string) {
  const profil = bundle.kuliner.find((k) => k.slug === slug);
  if (!profil) return null;
  return {
    profil,
    daftar_menu: menusBySlug[slug] || [],
  };
}

export interface KategoriInfo {
  nama: string;
  jumlah: number;
}

export type SortOption = "rating" | "ulasan" | "harga_asc" | "harga_desc";

export interface FilterKulinerOptions {
  kategori?: string;
  maxHarga?: number;
  minRating?: number;
  search?: string;
  sortBy?: SortOption;
}

const cachedKategoriList: KategoriInfo[] = (() => {
  const counts: Record<string, number> = {};
  for (const item of bundle.kuliner) {
    counts[item.kategori] = (counts[item.kategori] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, "id"));
})();

/** Mengembalikan seluruh kategori kuliner beserta jumlah lokasinya. */
export function getAllKategori(): KategoriInfo[] {
  return cachedKategoriList;
}

/** Mengembalikan seluruh lokasi kuliner yang sesuai filter kategori, harga, rating, dan pencarian. */
export function getSemuaKuliner(options: FilterKulinerOptions = {}) {
  const {
    kategori = "Semua",
    maxHarga = 200000,
    minRating = 0,
    search = "",
    sortBy = "rating",
  } = options;

  const normalizedKat = kategori.trim().toLowerCase();
  const searchWords = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

  const filtered = bundle.kuliner.filter((item, idx) => {
    if (normalizedKat && normalizedKat !== "semua" && normalizedKat !== "semua kategori") {
      if (item.kategori.toLowerCase() !== normalizedKat) return false;
    }
    if (item.harga_representatif > maxHarga) return false;
    if (item.rating_num < minRating) return false;
    if (searchWords.length > 0) {
      const entry = searchableIndex[idx];
      const haystack = `${entry.allTextLower} ${item.alamat.toLowerCase()}`;
      const haystackCompact = haystack.replace(/[^a-z0-9]/g, "");
      if (
        !searchWords.every((word) => {
          const compact = word.replace(/[^a-z0-9]/g, "");
          return haystack.includes(word) || (compact && haystackCompact.includes(compact));
        })
      ) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "harga_asc":
        return a.harga_representatif - b.harga_representatif || b.rating_num - a.rating_num;
      case "harga_desc":
        return b.harga_representatif - a.harga_representatif || b.rating_num - a.rating_num;
      case "ulasan":
        return b.jumlah_ulasan_num - a.jumlah_ulasan_num || b.rating_num - a.rating_num;
      case "rating":
      default:
        return b.rating_num - a.rating_num || b.jumlah_ulasan_num - a.jumlah_ulasan_num;
    }
  });

  return {
    total: sorted.length,
    total_dataset: bundle.kuliner.length,
    kategori_tersedia: cachedKategoriList,
    hasil: sorted,
  };
}
