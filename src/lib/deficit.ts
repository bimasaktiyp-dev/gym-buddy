/* Status defisit kalori harian.
 *
 * Aturan program: kalori olahraga TIDAK menambah jatah makan. Jadi "batas makan" = target kalori dari profil.
 * Perkiraan pengeluaran harian = BMR (Mifflin-St Jeor) × 1,2 (aktivitas dasar) + kalori aktif dari jam (Move).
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
  return bmr(weight, p.height_cm, year - p.birth_year, p.sex) * 1.2;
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

/** Menit jalan cepat (MET 4,3) untuk membakar `kcal` pada berat ini. */
export function walkMinutes(kcal: number, weight: number | null) {
  const perMin = (4.3 * 3.5 * (weight ?? 80)) / 200;
  return Math.max(5, Math.round(kcal / perMin / 5) * 5);
}
