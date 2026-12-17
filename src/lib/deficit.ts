/* Status defisit kalori harian.
 *
 * Aturan program: kalori olahraga TIDAK menambah jatah makan. Jadi "batas makan" = target kalori dari profil.
 * Logika sama dengan Huawei Health ("Stay Fit"):
 *   Total terbakar = Resting (BMR) + Active (Move dari jam).
 *   Resting bertambah sepanjang hari: BMR × (bagian hari yang sudah lewat). Satu hari penuh = BMR.
 *   Tidak dikali 1,2 karena gerak harian (langkah dll.) sudah masuk ke kalori Active dari jam.
 * Defisit = perkiraan pengeluaran − kalori masuk.
 */
import { bmr } from "./calc";

export type DeficitLevel = "aman" | "tipis" | "gagal" | "kosong";

export type DayDeficit = {
  day: string;
  level: DeficitLevel;
  intake: number | null;
  active: number | null;
  burnEst: number | null; // perkiraan total pengeluaran
  deficit: number | null; // + = defisit, − = surplus
  over: number; // kelebihan dari batas makan (0 bila tidak)
};

export type Profile = { sex: string | null; birth_year: number | null; height_cm: number | null; kcal_target: number };

/** Defisit minimal yang dianggap "aman" (≈ 0,25 kg/minggu). */
export const MIN_DEFICIT = 250;

export function baseBurn(p: Profile, weight: number | null, year: number) {
  if (!weight || !p.height_cm || !p.birth_year || (p.sex !== "L" && p.sex !== "P")) return null;
  return bmr(weight, p.height_cm, year - p.birth_year, p.sex);
}

export function dayDeficit(day: string, intake: number | null, active: number | null, base: number | null, target: number): DayDeficit {
  if (intake == null) return { day, level: "kosong", intake, active, burnEst: null, deficit: null, over: 0 };
  const over = Math.max(0, intake - target);
  const burnEst = base != null ? base + (active ?? 0) : null;
  const deficit = burnEst != null ? burnEst - intake : null;
  let level: DeficitLevel;
  if (deficit != null) {
    level = deficit < 0 ? "gagal" : over > 0 || deficit < MIN_DEFICIT ? "tipis" : "aman";
  } else {
    // Profil belum lengkap: pakai batas makan saja
    level = over > 200 ? "gagal" : over > 0 ? "tipis" : "aman";
  }
  return { day, level, intake, active, burnEst, deficit, over };
}

/** Bagian hari (0–1) yang sudah lewat di WIB, untuk menghitung resting kalori "sejauh ini". */
export function dayFractionWib(now = new Date()) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" })
    .format(now)
    .split(":")
    .map(Number);
  return Math.min(1, ((h % 24) * 60 + m) / 1440);
}

/**
 * Saran target kalori aktif (Move) per hari, tergantung berat badan.
 * Kalori aktivitas = MET × 3,5 × kg / 200 per menit, jadi makin berat → makin banyak kalori untuk gerakan yang sama.
 * Patokan: ±60 menit gerak sedang per hari (jalan cepat / olahraga ringan, MET bersih ±3,3) ≈ 5,8 kcal per kg.
 * Dibulatkan ke 50 kcal, minimal 250, maksimal 700 (aman untuk pemula).
 */
export function suggestMoveTarget(weight: number | null) {
  if (!weight) return null;
  const perMinute = (3.3 * 3.5 * weight) / 200;
  return Math.min(700, Math.max(250, Math.round((perMinute * 60) / 50) * 50));
}

/** Menit jalan cepat (MET 4,3; bersih 3,3 karena kalori aktif jam tidak termasuk BMR) untuk membakar `kcal` pada berat ini. */
export function walkMinutes(kcal: number, weight: number | null) {
  const perMin = ((4.3 - 1) * 3.5 * (weight ?? 80)) / 200;
  return Math.max(5, Math.round(kcal / perMin / 5) * 5);
}
