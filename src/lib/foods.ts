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

/** Emoji untuk makanan: dari kata di namanya dulu, kalau tidak ketemu dari kategorinya. */
const EMOJI_KATA: [RegExp, string][] = [
  [/lemonade/i, "🍋"],
  [/gado-gado/i, "🥗"],
  [/kentang goreng|fries/i, "🍟"],
  [/shake/i, "🥤"],
  [/pizza|pepperoni|domino/i, "🍕"],
  [/pisang/i, "🍌"],
  [/boba|pearl|milk tea|thai tea|taro/i, "🧋"],
  [/es krim|sundae|mcflurry|cone|gelato|frozen yog/i, "🍦"],
  [/kopi|coffee|americano|espresso|latte|cappuccino|macchiato|mocha|frappuccino|cold brew/i, "☕"],
  [/\bteh\b|\btea\b|ocha|matcha/i, "🍵"],
  [/susu|milk|kefir|yakult|probiotik/i, "🥛"],
  [/jus|smoothie|sari buah|lemonade/i, "🧃"],
  [/cola|soda|sprite|fanta|pepsi|root beer|float|isotonik|berenergi|sirup/i, "🥤"],
  [/air putih|air kelapa|kelapa muda/i, "💧"],
  [/burger|whopper|big mac|mcchicken|zinger/i, "🍔"],
  [/pizza/i, "🍕"],
  [/kentang goreng|french fries|fries|kentang/i, "🍟"],
  [/hot ?dog|sosis/i, "🌭"],
  [/kebab|burrito|wrap/i, "🌯"],
  [/sushi/i, "🍣"],
  [/udang|ebi|shrimp/i, "🍤"],
  [/\bmie?\b|bakmi|kwetiau|bihun|ifumie|spaghetti|ramen|indomie/i, "🍜"],
  [/bakso|soto|sop|sup|rawon|coto|tongseng|gulai|kuah|bubur/i, "🍲"],
  [/sate|satai/i, "🍢"],
  [/nasi goreng|nasi uduk|nasi kuning|nasi padang|nasi campur|nasi rames|nasi/i, "🍚"],
  [/lontong|ketupat|kupat/i, "🍙"],
  [/ayam|chicken|nugget|katsu|karaage|wings|sayap|paha|dada/i, "🍗"],
  [/telur|egg/i, "🥚"],
  [/ikan|lele|gurame|nila|tongkol|tuna|salmon|bandeng|teri|fish|cakalang|cumi/i, "🐟"],
  [/sapi|daging|rendang|steak|beef|sirloin|iga|dendeng|kambing|empal|yakiniku/i, "🥩"],
  [/tahu|tempe|oncom/i, "🫘"],
  [/salad|gado|pecel|karedok|urap|lalap|capcay|kangkung|bayam|sayur|brokoli|buncis|tauge|terong/i, "🥗"],
  [/sambal|cabai|cabe/i, "🌶️"],
  [/pisang/i, "🍌"],
  [/apel/i, "🍎"],
  [/jeruk/i, "🍊"],
  [/semangka|melon/i, "🍉"],
  [/mangga/i, "🥭"],
  [/anggur/i, "🍇"],
  [/stroberi|strawberry/i, "🍓"],
  [/alpuka?t|alpokat/i, "🥑"],
  [/nanas/i, "🍍"],
  [/donat|donut/i, "🍩"],
  [/cokelat|coklat|choco/i, "🍫"],
  [/kue|cake|bolu|brownies|tart|lapis/i, "🍰"],
  [/roti|toast|sandwich|croissant|bun/i, "🍞"],
  [/pancake|martabak manis|terang bulan|waffle/i, "🥞"],
  [/martabak|gorengan|bakwan|risol|lumpia|pastel|tempura|pangsit|siomay|dimsum|ekkado|perkedel/i, "🥟"],
  [/popcorn/i, "🍿"],
  [/keripik|kerupuk|chips/i, "🥨"],
  [/puding|pudding|jelly|agar/i, "🍮"],
  [/yoghurt|yogurt|granola|oat|sereal|cornflakes/i, "🥣"],
  [/madu/i, "🍯"],
  [/^(garam|bumbu|kecap|saus|mayones|minyak|margarin|gula|selai|meses)/i, "🧂"],
  [/es |cendol|dawet|doger|teler|campur|cincau|wedang|bajigur|ronde/i, "🍧"],
];
const EMOJI_KATEGORI: Record<string, string> = {
  "Makanan Pokok": "🍚",
  "Makanan Lengkap": "🍛",
  "Lauk Hewani": "🍗",
  "Lauk Nabati": "🫘",
  "Lauk Padang": "🍛",
  "Ikan Asin": "🐟",
  Sayur: "🥬",
  Buah: "🍎",
  Jajanan: "🍡",
  "Roti & Kue": "🥐",
  "Fast Food": "🍔",
  "Resto Cepat Saji Lokal": "🍱",
  Sambal: "🌶️",
  "Bumbu & Pelengkap": "🧂",
  "Es Krim & Dessert": "🍨",
  Yoghurt: "🥣",
  Minuman: "🥤",
  "Minuman Kekinian": "🧋",
};
export const kategoriEmoji = (c: string) => EMOJI_KATEGORI[c] ?? "🍽️";
export function foodEmoji(name: string, kategori?: string | null) {
  for (const [re, e] of EMOJI_KATA) if (re.test(name)) return e;
  return kategori ? kategoriEmoji(kategori) : "🍽️";
}
