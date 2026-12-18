/** Tipe & hitungan gym (dipakai server dan client, tanpa akses database). */

export type ProgramExercise = { name: string; sets: number; reps: string };
export type GymTemplate = { id: number; name: string; exercises: ProgramExercise[] };

export type GymSet = { kg: number | null; reps: number | null };
export type SessionExercise = { name: string; sets: GymSet[] };
export type GymSession = {
  id: number;
  day: string;
  title: string;
  duration_min: number | null;
  rpe: number | null;
  active_kcal: number | null;
  template_id: number | null;
  note: string | null;
  exercises: SessionExercise[];
};

/** Skala RPE (rate of perceived exertion) 1–10, versi sederhana. */
export const RPE_LABEL: Record<number, string> = {
  1: "Sangat ringan",
  2: "Ringan",
  3: "Ringan",
  4: "Sedang",
  5: "Sedang",
  6: "Agak berat",
  7: "Berat",
  8: "Berat sekali",
  9: "Hampir maksimal",
  10: "Maksimal",
};

export const parseJson = <T,>(s: string | null | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

/** Kunci nama gerakan supaya "Bench press" dan "bench  Press" dianggap sama. */
export const exKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

/** Set terberat (kg paling besar, lalu reps paling banyak). */
export function topSet(sets: GymSet[]): GymSet | null {
  return sets.filter((s) => s.kg != null || s.reps != null).reduce<GymSet | null>((b, s) => {
    if (!b) return s;
    const [bk, sk] = [b.kg ?? 0, s.kg ?? 0];
    return sk > bk || (sk === bk && (s.reps ?? 0) > (b.reps ?? 0)) ? s : b;
  }, null);
}

/** Volume = Σ kg × reps (indikator total kerja). */
export const volume = (sets: GymSet[]) => sets.reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0);

export const setText = (s: GymSet | null) =>
  !s ? "–" : s.kg != null && s.reps != null ? `${s.kg.toLocaleString("id-ID")} kg × ${s.reps}` : s.kg != null ? `${s.kg.toLocaleString("id-ID")} kg` : `${s.reps} rep`;

/** Catatan terakhir tiap gerakan (sesi terbaru dulu) → dipakai sebagai contoh isi di form latihan. */
export function lastByExercise(sessions: GymSession[]): Record<string, GymSet[]> {
  const out: Record<string, GymSet[]> = {};
  for (const s of sessions) for (const e of s.exercises) if (!out[exKey(e.name)] && e.sets.length) out[exKey(e.name)] = e.sets;
  return out;
}
