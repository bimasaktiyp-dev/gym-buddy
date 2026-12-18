import data from "./foods.json";

/**
 * Database gizi makanan & minuman Indonesia (asset/Database_Gizi_Makanan_Minuman_Indonesia.xlsx,
 * diubah lewat scripts/import-foods.py). Semua angka = per 1 porsi seberat `g` gram (atau ml untuk minuman).
 */
export type Food = {
  id: number;
  c: string; // kategori
  n: string; // nama
  u: string | null; // ukuran rumah tangga, mis. "1 gelas"
  g: number; // berat 1 porsi (g / ml)
  ml: boolean; // minuman → satuan ml
  k: number; // kcal per porsi
  p: number; // protein g
  f: number; // lemak g
  cb: number; // karbohidrat g
  s: string; // sumber
};

export const FOODS = data as Food[];
export const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f]));
export const KATEGORI = [...new Set(FOODS.map((f) => f.c))];

export const MEALS = [
  { key: "sarapan", label: "Sarapan", short: "Sarapan" },
  { key: "siang", label: "Makan siang", short: "Siang" },
  { key: "malam", label: "Makan malam", short: "Malam" },
  { key: "camilan", label: "Tanpa jadwal", short: "Tanpa jadwal" },
] as const;
export type Meal = (typeof MEALS)[number]["key"];

/** Tebakan waktu makan dari jam WIB. */
export function mealNow(): Meal {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));
  return h < 10 ? "sarapan" : h < 15 ? "siang" : h < 17 ? "camilan" : "malam";
}

/** Satuan: "porsi" atau "g" (gram / ml). Hasil gizi dihitung proporsional dari berat. */
export function nutrition(f: Food, qty: number, unit: "porsi" | "g") {
  const grams = unit === "porsi" ? qty * f.g : qty;
  const r = grams / f.g;
  return { grams, kcal: f.k * r, protein: f.p * r, fat: f.f * r, carb: f.cb * r };
}

export const porsiText = (f: Food) => `${f.u && !/^1 porsi$/i.test(f.u) ? `${f.u} · ` : "1 porsi · "}${f.g.toLocaleString("id-ID")} ${f.ml ? "ml" : "g"}`;

export const sumberText = (s: string) => (s.startsWith("TKPI") ? "TKPI Kemenkes" : s === "Estimasi" ? "Perkiraan umum" : "Lampiran UB");

/** Cari: semua kata harus ada di nama/kategori (tanpa beda huruf besar/kecil). */
export function searchFoods(query: string, limit = 40): Food[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return FOODS.map((f) => {
    const n = f.n.toLowerCase();
    if (!words.every((w) => n.includes(w) || f.c.toLowerCase().includes(w))) return null;
    // Prioritas: nama diawali kata pertama, lalu nama lebih pendek
    const score = (n.startsWith(words[0]) ? 0 : n.includes(` ${words[0]}`) ? 1 : 2) * 1000 + n.length;
    return { f, score };
  })
    .filter((x): x is { f: Food; score: number } => x != null)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((x) => x.f);
}
