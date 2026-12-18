import "server-only";
import { JENIS_KARDIO } from "./constants";
import { q } from "./db";
import { addDays, todayJakarta } from "./dates";

export type Activity = {
  id: number | null; // null = hari gym dari centang "gym" (tanpa detail)
  day: string;
  start_time: string | null;
  kind: string;
  duration_min: number | null;
  active_kcal: number | null;
  avg_hr: number | null;
  training_load: number | null;
  aerobic_te: number | null;
  recovery_h: number | null;
  /** Sesi dari menu Gym (detail beban ada di sana). */
  gym_id?: number;
  title?: string;
};

export const RANGES = { "30": "30 hari", "90": "3 bulan", "365": "1 tahun", all: "Semua" } as const;
export type RangeKey = keyof typeof RANGES;

export type SportSummary = {
  kind: string;
  count: number;
  minutes: number;
  kcal: number;
  hrAvg: number | null;
  last: string;
};

/** Semua aktivitas (kardio/olahraga tercatat + hari yang dicentang "gym" tanpa catatan gym). */
export async function getActivities(username: string, range: RangeKey) {
  const today = todayJakarta();
  const since = range === "all" ? "0000-00-00" : addDays(today, -Number(range) + 1);
  const [cardio, gymDays, sessions] = await Promise.all([
    q<Activity>(
      `SELECT id, day, start_time, kind, duration_min, active_kcal, avg_hr, training_load, aerobic_te, recovery_h
         FROM cardio WHERE username = $1 AND day >= $2
        ORDER BY day DESC, start_time DESC NULLS LAST, id DESC`,
      [username, since],
    ),
    q<{ day: string }>(`SELECT day FROM daily_log WHERE username = $1 AND gym = true AND day >= $2`, [username, since]),
    q<{ id: number; day: string; title: string; duration_min: number | null; active_kcal: number | null }>(
      `SELECT id, day, title, duration_min, active_kcal FROM gym_session WHERE username = $1 AND day >= $2`,
      [username, since],
    ),
  ]);
  const gymLogged = new Set(cardio.filter((c) => c.kind === "gym").map((c) => c.day));
  // Sesi dari menu Gym (kecuali hari yang sudah ada catatan gym dari jam/screenshot, supaya tidak dobel)
  const fromGym: Activity[] = sessions
    .filter((s) => !gymLogged.has(s.day))
    .map((s) => ({ id: null, gym_id: s.id, title: s.title, day: s.day, start_time: null, kind: "gym", duration_min: s.duration_min, active_kcal: s.active_kcal, avg_hr: null, training_load: null, aerobic_te: null, recovery_h: null }));
  for (const s of sessions) gymLogged.add(s.day);
  const extra: Activity[] = gymDays
    .filter((g) => !gymLogged.has(g.day))
    .map((g) => ({ id: null, day: g.day, start_time: null, kind: "gym", duration_min: null, active_kcal: null, avg_hr: null, training_load: null, aerobic_te: null, recovery_h: null }));
  const all = [...cardio, ...fromGym, ...extra].sort((a, b) => (b.day + (b.start_time ?? "")).localeCompare(a.day + (a.start_time ?? "")));
  return { today, since, all };
}

/** Ringkasan per sport, urut sesuai daftar sport. */
export function summarize(list: Activity[]): SportSummary[] {
  const map = new Map<string, SportSummary & { hrSum: number; hrN: number }>();
  for (const a of list) {
    const s = map.get(a.kind) ?? { kind: a.kind, count: 0, minutes: 0, kcal: 0, hrAvg: null, last: a.day, hrSum: 0, hrN: 0 };
    s.count += 1;
    s.minutes += a.duration_min ?? 0;
    s.kcal += a.active_kcal ?? 0;
    if (a.avg_hr) {
      s.hrSum += a.avg_hr;
      s.hrN += 1;
    }
    if (a.day > s.last) s.last = a.day;
    map.set(a.kind, s);
  }
  const order = Object.keys(JENIS_KARDIO);
  return [...map.values()]
    .map(({ hrSum, hrN, ...s }) => ({ ...s, hrAvg: hrN ? Math.round(hrSum / hrN) : null }))
    .sort((a, b) => (order.indexOf(a.kind) + 99 * Number(!order.includes(a.kind))) - (order.indexOf(b.kind) + 99 * Number(!order.includes(b.kind))));
}

/** Jumlah sesi per minggu per sport (minggu mulai Senin), untuk grafik batang bertumpuk. */
export function weekly(list: Activity[], today: string, weeks: number) {
  const monday = (day: string) => {
    const d = new Date(`${day}T00:00:00Z`);
    const dow = (d.getUTCDay() + 6) % 7;
    return addDays(day, -dow);
  };
  const thisWeek = monday(today);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * (weeks - 1 - i)));
  const rows = starts.map((start) => ({ start, byKind: {} as Record<string, number>, sessions: 0 }));
  const idx = new Map(starts.map((s, i) => [s, i]));
  for (const a of list) {
    const i = idx.get(monday(a.day));
    if (i == null) continue;
    rows[i].sessions += 1;
    rows[i].byKind[a.kind] = (rows[i].byKind[a.kind] ?? 0) + 1;
  }
  return rows;
}
