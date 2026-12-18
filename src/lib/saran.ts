import { FOOD_BY_ID, type Food, type Meal } from "./foods";

/**
 * Saran menu harian dari database makanan, disesuaikan dengan target kalori.
 * Pembagian kalori umum (pedoman gizi seimbang): sarapan ±25%, makan siang ±35%, makan malam ±30%, buah/selingan ±10%.
 * Isi piring mengikuti "Isi Piringku" (Kemenkes): lauk protein + sayur + karbo secukupnya; lauk dipilih yang tidak digoreng.
 */
export const BAGIAN: { key: Meal; label: string; pct: number }[] = [
  { key: "sarapan", label: "Sarapan", pct: 0.25 },
  { key: "siang", label: "Makan siang", pct: 0.35 },
  { key: "malam", label: "Makan malam", pct: 0.3 },
  { key: "camilan", label: "Buah / selingan", pct: 0.1 },
];

// Pilihan yang dikurasi: rebus/kukus/bakar/pepes, tinggi protein, data gizinya wajar.
const KARBO_PAGI = [27, 19, 17, 15, 14, 9];
const KARBO = [4, 9, 15, 17];
const PROTEIN_PAGI = [95, 56, 106, 119];
const PROTEIN = [73, 88, 93, 90, 69, 101, 108, 92, 106];
const SAYUR = [132, 129, 130, 146, 133, 135, 136, 134, 145];
// Lauk tambahan kalau budget besar (protein nabati/telur)
const TAMBAHAN = [119, 95, 106, 103];
const BUAH = [149, 164, 175, 160, 174, 172, 153, 167, 184, 173, 177, 176];

export type ComboItem = { food: Food; qty: number; kcal: number; protein: number };
export type Combo = { items: ComboItem[]; kcal: number; protein: number };

const half = (x: number) => Math.round(x * 2) / 2;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const pick = (ids: number[], seed: number) => FOOD_BY_ID.get(ids[((seed % ids.length) + ids.length) % ids.length])!;
const item = (food: Food, qty: number): ComboItem => ({ food, qty, kcal: food.k * qty, protein: food.p * qty });
const combo = (items: ComboItem[]): Combo => ({ items, kcal: items.reduce((a, i) => a + i.kcal, 0), protein: items.reduce((a, i) => a + i.protein, 0) });

/** Angka acak tetap per tanggal: saran berganti tiap hari, tapi tidak berubah saat halaman dibuka ulang. */
const daySeed = (day: string) => [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);

/** Satu paket makan (lauk + sayur + karbo) yang mendekati `budget` kcal (±15%). */
function plate(meal: Meal, budget: number, seed: number): Combo {
  const pagi = meal === "sarapan";
  const prot = pick(pagi ? PROTEIN_PAGI : PROTEIN, seed);
  const sayur = pick(SAYUR, seed * 7 + 3);
  const karbo = pick(pagi ? KARBO_PAGI : KARBO, seed * 3 + 1);
  const maxK = karbo.g <= 40 ? 4 : 2;
  const maxP = pagi ? 3 : 2;
  // Awal: lauk ±35% kalori (protein utama), sayur 1 porsi (kalau budget cukup), sisanya karbo
  let pq = clamp(half((budget * 0.35) / prot.k), 0.5, maxP);
  let sq = budget >= 300 && (!pagi || budget > 450) ? 1 : 0;
  const total = (kq: number) => prot.k * pq + sayur.k * sq + karbo.k * kq;
  let kq = clamp(half((budget - prot.k * pq - sayur.k * sq) / karbo.k), 0, maxK);
  // Kalau masih kurang: tambah karbo, lalu lauk. Kalau kelebihan: kurangi karbo, sayur, lalu lauk.
  for (let i = 0; i < 12 && total(kq) < budget * 0.85; i++) {
    if (kq < maxK) kq += 0.5;
    else if (pq < maxP) pq += 0.5;
    else break;
  }
  for (let i = 0; i < 12 && total(kq) > budget * 1.1; i++) {
    if (kq > 0) kq -= 0.5;
    else if (sq > 0) sq = 0;
    else if (pq > 0.5) pq -= 0.5;
    else break;
  }
  const items = [item(prot, pq), ...(sq ? [item(sayur, sq)] : []), ...(kq > 0 ? [item(karbo, kq)] : [])];
  // Masih kurang jauh (porsi sudah wajar maksimal) → tambah lauk kedua
  const gap = budget - total(kq);
  if (gap > budget * 0.15) {
    const extra = pick(TAMBAHAN.filter((id) => id !== prot.id && !(pagi && id === 95)), seed);
    const eq = clamp(half(gap / extra.k), 1, 2);
    if (extra.k * eq <= gap + budget * 0.1) items.push(item(extra, eq)); // jangan sampai lewat budget
  }
  return combo(items);
}

/** Buah 1–2 macam yang totalnya mendekati budget. */
function fruit(budget: number, seed: number): Combo {
  const a = pick(BUAH, seed);
  const b = pick(BUAH, seed + 5);
  if (budget < a.k * 1.5) return combo([item(a, clamp(half(budget / a.k), 1, 3))]);
  const aq = clamp(half(budget / 2 / a.k), 1, 3);
  return combo([item(a, aq), item(b, clamp(half((budget - a.k * aq) / b.k), 1, 3))]);
}

export type SaranMeal = { key: Meal; label: string; budget: number; eaten: number; left: number; options: Combo[] };

/** Saran per waktu makan; budget dikurangi yang sudah dicatat di waktu makan itu. */
export function saranHarian(target: number, day: string, eaten: Record<string, number>): SaranMeal[] {
  const s = daySeed(day);
  return BAGIAN.map((b, i) => {
    const budget = Math.round((target * b.pct) / 10) * 10;
    const e = eaten[b.key] ?? 0;
    const left = budget - e;
    const options =
      left < (b.key === "camilan" ? 60 : 150)
        ? []
        : b.key === "camilan"
          ? [fruit(left, s), fruit(left, s + 3)]
          : [plate(b.key, left, s + i * 11), plate(b.key, left, s + i * 11 + 1)];
    return { key: b.key, label: b.label, budget, eaten: e, left, options };
  });
}
