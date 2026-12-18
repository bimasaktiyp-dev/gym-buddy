"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { isValidDay, todayJakarta } from "@/lib/dates";
import { parseJson, type ProgramExercise, type SessionExercise } from "@/lib/gym";
import type { FormState } from "./auth";

const toNum = (v: unknown) => {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return String(v ?? "").trim() === "" || !Number.isFinite(n) ? null : n;
};
const clean = (s: unknown, max: number) => String(s ?? "").trim().replace(/\s+/g, " ").slice(0, max);

/** Simpan program dari pelatih (baru, atau ubah bila ada id). */
export async function saveGymTemplate(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = clean(fd.get("name"), 60);
  if (!name) return { error: "Kasih nama programnya, mis. \"Hari A – Dada & trisep\"." };
  const raw = parseJson<Partial<ProgramExercise>[]>(String(fd.get("exercises") ?? ""), []);
  const exercises: ProgramExercise[] = raw
    .map((e) => ({ name: clean(e.name, 60), sets: Math.min(10, Math.max(1, Math.round(Number(e.sets) || 3))), reps: clean(e.reps, 12) || "10" }))
    .filter((e) => e.name)
    .slice(0, 30);
  if (!exercises.length) return { error: "Isi minimal 1 gerakan." };
  const id = Number(fd.get("id")) || null;
  if (id) {
    await q(`UPDATE gym_template SET name = $3, exercises = $4 WHERE id = $1 AND username = $2`, [id, user.username, name, JSON.stringify(exercises)]);
  } else {
    await q(`INSERT INTO gym_template (username, name, exercises) VALUES ($1, $2, $3)`, [user.username, name, JSON.stringify(exercises)]);
  }
  revalidatePath("/gym");
  return { ok: `Program "${name}" ${id ? "diperbarui" : "tersimpan"} (${exercises.length} gerakan).` };
}

export async function deleteGymTemplate(id: number) {
  const user = await requireUser();
  await q(`DELETE FROM gym_template WHERE id = $1 AND username = $2`, [id, user.username]);
  revalidatePath("/gym");
}

/** Simpan satu sesi latihan gym. Hari itu otomatis ditandai "gym". */
export async function saveGymSession(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = String(fd.get("day") || todayJakarta());
  if (!isValidDay(day) || day > todayJakarta()) return { error: "Tanggal tidak valid." };
  const duration = toNum(fd.get("duration_min"));
  const rpe = toNum(fd.get("rpe"));
  const kcal = toNum(fd.get("active_kcal"));
  if (duration != null && (duration < 1 || duration > 600)) return { error: "Durasi 1–600 menit." };
  if (rpe != null && (rpe < 1 || rpe > 10)) return { error: "RPE 1–10." };
  if (kcal != null && (kcal < 0 || kcal > 5000)) return { error: "Kalori aktif 0–5.000 kcal." };

  const raw = parseJson<{ name?: string; sets?: { kg?: unknown; reps?: unknown }[] }[]>(String(fd.get("exercises") ?? ""), []);
  const exercises: SessionExercise[] = [];
  for (const e of raw.slice(0, 30)) {
    const name = clean(e.name, 60);
    const sets = (e.sets ?? [])
      .slice(0, 10)
      .map((s) => ({ kg: toNum(s.kg), reps: toNum(s.reps) }))
      .filter((s) => s.kg != null || s.reps != null);
    if (sets.some((s) => (s.kg != null && (s.kg < 0 || s.kg > 500)) || (s.reps != null && (s.reps < 0 || s.reps > 200)))) {
      return { error: `Cek angka di "${name || "gerakan"}": beban 0–500 kg, reps 0–200.` };
    }
    if (name && sets.length) exercises.push({ name, sets: sets.map((s) => ({ kg: s.kg, reps: s.reps == null ? null : Math.round(s.reps) })) });
  }
  if (!exercises.length && duration == null) return { error: "Isi durasi latihan, atau beban minimal 1 gerakan." };

  const templateId = Number(fd.get("template_id")) || null;
  const title = clean(fd.get("title"), 60) || "Latihan gym";
  const note = clean(fd.get("note"), 500) || null;
  const id = Number(fd.get("id")) || null;
  const vals = [day, title, duration == null ? null : Math.round(duration), rpe == null ? null : Math.round(rpe), kcal == null ? null : Math.round(kcal), templateId, note, JSON.stringify(exercises)];
  if (id) {
    await q(
      `UPDATE gym_session SET day=$3, title=$4, duration_min=$5, rpe=$6, active_kcal=$7, template_id=$8, note=$9, exercises=$10 WHERE id=$1 AND username=$2`,
      [id, user.username, ...vals],
    );
  } else {
    await q(
      `INSERT INTO gym_session (username, day, title, duration_min, rpe, active_kcal, template_id, note, exercises) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [user.username, ...vals],
    );
  }
  await q(
    `INSERT INTO daily_log (username, day, gym) VALUES ($1, $2, true)
     ON CONFLICT (username, day) DO UPDATE SET gym = true, updated_at = now()`,
    [user.username, day],
  );
  revalidatePath("/", "layout");
  const nSet = exercises.reduce((a, e) => a + e.sets.length, 0);
  return { ok: `Latihan ${id ? "diperbarui" : "tersimpan"}${nSet ? `: ${exercises.length} gerakan, ${nSet} set` : ""}. 💪` };
}

export async function deleteGymSession(id: number) {
  const user = await requireUser();
  const [row] = await q<{ day: string }>(`DELETE FROM gym_session WHERE id = $1 AND username = $2 RETURNING day`, [id, user.username]);
  if (row) {
    // Lepas tanda gym hari itu kalau tidak ada latihan gym lain yang tercatat
    await q(
      `UPDATE daily_log SET gym = false, updated_at = now()
        WHERE username = $1 AND day = $2
          AND NOT EXISTS (SELECT 1 FROM gym_session WHERE username = $1 AND day = $2)
          AND NOT EXISTS (SELECT 1 FROM cardio WHERE username = $1 AND day = $2 AND kind = 'gym')`,
      [user.username, row.day],
    );
  }
  revalidatePath("/", "layout");
}
