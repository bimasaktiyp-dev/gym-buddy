import "server-only";
import { q } from "./db";
import { addDays, daysBetween, todayJakarta } from "./dates";

export type DailyLog = {
  day: string;
  weight_kg: number | null;
  kcal: number | null;
  protein_g: number | null;
  gym: boolean;
  rest_day: boolean;
  burned_kcal: number | null;
  steps: number | null;
  sleep_h: number | null;
  resting_hr: number | null;
  note: string | null;
};

export type BodyComp = {
  id: number;
  day: string;
  weight_kg: number;
  bmi: number | null;
  fat_pct: number | null;
  fat_kg: number | null;
  smm_pct: number | null;
  smm_kg: number | null;
  muscle_pct: number | null;
  muscle_kg: number | null;
  water_pct: number | null;
  water_kg: number | null;
  vfat: number | null;
  bmr_kcal: number | null;
  labels: string | null; // JSON label status OKOK
};

export type Cardio = {
  id: number;
  day: string;
  start_time: string | null;
  kind: string;
  duration_min: number;
  active_kcal: number | null;
  avg_hr: number | null;
  training_load: number | null;
  aerobic_te: number | null;
  recovery_h: number | null;
};

export { JENIS_KARDIO } from "./constants";

export async function getDailyLogs(username: string): Promise<DailyLog[]> {
  return q<DailyLog>(
    `SELECT day, weight_kg, kcal, protein_g, gym, rest_day, burned_kcal, steps, sleep_h, resting_hr, note FROM daily_log WHERE username = $1 ORDER BY day`,
    [username],
  );
}

export async function getBodyComps(username: string): Promise<BodyComp[]> {
  return q<BodyComp>(
    `SELECT id, day, weight_kg, bmi, fat_pct, fat_kg, smm_pct, smm_kg, muscle_pct, muscle_kg, water_pct, water_kg, vfat, bmr_kcal, labels
     FROM body_comp WHERE username = $1 ORDER BY day, id`,
    [username],
  );
}

export async function getCardio(username: string, sinceDay?: string): Promise<Cardio[]> {
  return q<Cardio>(
    `SELECT id, day, start_time, kind, duration_min, active_kcal, avg_hr, training_load, aerobic_te, recovery_h
     FROM cardio WHERE username = $1 AND day >= $2 ORDER BY day DESC, start_time DESC NULLS LAST, id DESC`,
    [username, sinceDay ?? "0000-00-00"],
  );
}

// ---------- Perhitungan ----------

export type WeightPoint = { day: string; weight: number; avg7: number };

/** Rata-rata 7 hari ke belakang (termasuk hari itu) dari hari yang ada datanya. */
export function weightSeries(logs: DailyLog[]): WeightPoint[] {
  const pts = logs.filter((l) => l.weight_kg != null).map((l) => ({ day: l.day, weight: l.weight_kg as number }));
  return pts.map((p) => {
    const start = addDays(p.day, -6);
    const win = pts.filter((x) => x.day >= start && x.day <= p.day);
    const avg7 = win.reduce((s, x) => s + x.weight, 0) / win.length;
    return { ...p, avg7 };
  });
}

/** Hari berturut-turut sampai hari ini (atau kemarin) yang ada timbangannya. */
export function weighStreak(logs: DailyLog[], today = todayJakarta()): number {
  const days = new Set(logs.filter((l) => l.weight_kg != null).map((l) => l.day));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export type Milestone = { start: number; target: number; current: number; pct: number; lost: number };

export function milestone(startWeight: number | null, current: number | null, pctTarget: number): Milestone | null {
  if (startWeight == null || current == null) return null;
  const target = Math.round(startWeight * (1 - pctTarget / 100) * 10) / 10;
  const lost = startWeight - current;
  const pct = Math.max(0, Math.min(100, (lost / (startWeight - target)) * 100));
  return { start: startWeight, target, current, pct, lost };
}

/** Body comp pembanding: yang terakhir minimal 5 hari sebelum data terbaru (≈ minggu lalu). */
export function previousComp(comps: BodyComp[]): BodyComp | null {
  if (comps.length < 2) return null;
  const last = comps[comps.length - 1];
  for (let i = comps.length - 2; i >= 0; i--) {
    if (daysBetween(comps[i].day, last.day) >= 5) return comps[i];
  }
  return comps[comps.length - 2];
}

export type Tone = "good" | "neutral" | "bad" | "none";

/** Arah yang diinginkan: "down" (berat, lemak, v-fat) atau "keep" (otot: jangan turun). */
export function tone(delta: number | null, want: "down" | "keep", eps: number): Tone {
  if (delta == null) return "none";
  if (want === "down") {
    if (delta < -eps) return "good";
    if (delta > eps) return "bad";
    return "neutral";
  }
  if (delta >= -eps) return "good";
  if (delta >= -eps * 2.5) return "neutral";
  return "bad";
}

export type WeekSummary = {
  burnedAvg: number | null;
  stepsAvg: number | null;
  sleepAvg: number | null;
  kcalAvg: number | null;
  proteinAvg: number | null;
  kcalDays: number;
  cardioKcal: number;
  cardioCount: number;
  gymCount: number;
};

export function weekSummary(logs: DailyLog[], cardio: Cardio[], today = todayJakarta()): WeekSummary {
  const start = addDays(today, -6);
  const week = logs.filter((l) => l.day >= start && l.day <= today);
  const withKcal = week.filter((l) => l.kcal != null);
  const withProt = week.filter((l) => l.protein_g != null);
  const c = cardio.filter((x) => x.day >= start && x.day <= today);
  const avgOf = (k: "burned_kcal" | "steps" | "sleep_h") => {
    const xs = week.map((l) => l[k]).filter((x): x is number => x != null);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  return {
    burnedAvg: avgOf("burned_kcal"),
    stepsAvg: avgOf("steps"),
    sleepAvg: avgOf("sleep_h"),
    kcalAvg: withKcal.length ? withKcal.reduce((s, l) => s + (l.kcal as number), 0) / withKcal.length : null,
    proteinAvg: withProt.length ? withProt.reduce((s, l) => s + (l.protein_g as number), 0) / withProt.length : null,
    kcalDays: withKcal.length,
    cardioKcal: c.reduce((s, x) => s + (x.active_kcal ?? 0), 0),
    cardioCount: c.length,
    gymCount: week.filter((l) => l.gym).length,
  };
}

export type DayPoint = { day: string; kcal: number | null; burned: number | null; steps: number | null; sleep: number | null; protein: number | null };

/** N hari terakhir (termasuk hari kosong), untuk grafik batang. */
export function lastDays(logs: DailyLog[], n: number, today = todayJakarta()): DayPoint[] {
  const by = new Map(logs.map((l) => [l.day, l]));
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - n + 1);
    const l = by.get(day);
    return { day, kcal: l?.kcal ?? null, burned: l?.burned_kcal ?? null, steps: l?.steps ?? null, sleep: l?.sleep_h ?? null, protein: l?.protein_g ?? null };
  });
}

export function cardioByKind(cardio: Cardio[]) {
  const m = new Map<string, { kcal: number; minutes: number; count: number }>();
  for (const c of cardio) {
    const e = m.get(c.kind) ?? { kcal: 0, minutes: 0, count: 0 };
    e.kcal += c.active_kcal ?? 0;
    e.minutes += c.duration_min;
    e.count += 1;
    m.set(c.kind, e);
  }
  return m;
}

/** Ringkasan lengkap satu orang, dipakai beranda dan halaman berdua. */
export async function getOverview(username: string, milestonePct: number) {
  const today = todayJakarta();
  const [logs, comps, cardio] = await Promise.all([
    getDailyLogs(username),
    getBodyComps(username),
    getCardio(username, addDays(today, -30)),
  ]);
  const series = weightSeries(logs);
  const baseline = comps[0] ?? null;
  const startWeight = baseline?.weight_kg ?? series[0]?.weight ?? null;
  const currentAvg = series.length ? series[series.length - 1].avg7 : null;
  const latest = comps.length ? comps[comps.length - 1] : null;
  const prev = previousComp(comps);
  const todayLog = logs.find((l) => l.day === today) ?? null;
  return {
    today,
    logs,
    comps,
    cardio,
    series,
    baseline,
    latest,
    prev,
    todayLog,
    cardioToday: cardio.filter((c) => c.day === today),
    currentAvg,
    milestone: milestone(startWeight, currentAvg, milestonePct),
    streak: weighStreak(logs, today),
    week: weekSummary(logs, cardio, today),
    days7: lastDays(logs, 7, today),
    cardio30: cardioByKind(cardio),
  };
}

export type Overview = Awaited<ReturnType<typeof getOverview>>;

/* ---------------- Minum air ---------------- */

export type WaterEntry = { id: number; day: string; at: string; ml: number };

/** Target minum default bila belum diatur: kebutuhan cairan dari minuman (±80% asupan cukup harian IOM). */
export function waterTarget(user: { water_target_ml: number | null; sex: string | null }) {
  return user.water_target_ml ?? (user.sex === "P" ? 2200 : 3000);
}

export async function getWater(username: string, sinceDay: string) {
  const rows = await q<{ id: number; day: string; at: string | Date; ml: number }>(
    `SELECT id, day, at, ml FROM water_log WHERE username = $1 AND day >= $2 ORDER BY at`,
    [username, sinceDay],
  );
  return rows.map((r) => ({ id: r.id, day: r.day, at: new Date(r.at).toISOString(), ml: Number(r.ml) }));
}

/** Ringkasan minum: hari ini + 7 hari terakhir. */
export async function getWaterSummary(username: string, today = todayJakarta()) {
  const entries = await getWater(username, addDays(today, -6));
  const todayEntries = entries.filter((e) => e.day === today);
  const byDay = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, ml: entries.filter((e) => e.day === day).reduce((a, e) => a + e.ml, 0) };
  });
  return {
    today,
    todayEntries,
    todayMl: todayEntries.reduce((a, e) => a + e.ml, 0),
    lastAt: todayEntries.at(-1)?.at ?? null,
    byDay,
  };
}
