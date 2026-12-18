"use server";

import { isPremium, PREMIUM_ERROR } from "@/lib/premium";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { isValidDay, todayJakarta } from "@/lib/dates";
import { JENIS_KARDIO } from "@/lib/constants";
import { autoProtein } from "@/lib/calc";
import type { FormState } from "./auth";

/** Angka dari form; terima koma sebagai desimal. Kosong -> null. */
function num(fd: FormData, key: string): number | null {
  const raw = String(fd.get(key) ?? "").trim().replace(",", ".");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function dayOf(fd: FormData): string | null {
  const d = String(fd.get("day") || todayJakarta());
  if (!isValidDay(d)) return null;
  if (d > todayJakarta()) return null;
  return d;
}

function done(msg: string): FormState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

function inRange(n: number | null, min: number, max: number) {
  return n == null || (Number.isFinite(n) && n >= min && n <= max);
}

type DailyCol = "weight_kg" | "kcal" | "protein_g" | "gym" | "rest_day" | "burned_kcal" | "steps" | "sleep_h" | "resting_hr" | "note";

async function upsertDaily(username: string, day: string, col: DailyCol, value: unknown) {
  await q(
    `INSERT INTO daily_log (username, day, ${col}) VALUES ($1, $2, $3)
     ON CONFLICT (username, day) DO UPDATE SET ${col} = EXCLUDED.${col}, updated_at = now()`,
    [username, day, value],
  );
}

export async function saveWeight(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = dayOf(fd);
  const w = num(fd, "weight");
  if (!day) return { error: "Tanggal tidak valid." };
  if (w == null || !inRange(w, 30, 300)) return { error: "Berat harus antara 30–300 kg." };
  await upsertDaily(user.username, day, "weight_kg", w);
  return done(`Berat ${w.toLocaleString("id-ID")} kg tersimpan.`);
}

export async function saveNutrition(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = dayOf(fd);
  const kcal = num(fd, "kcal");
  const protein = num(fd, "protein");
  if (!day) return { error: "Tanggal tidak valid." };
  if (kcal == null && protein == null) return { error: "Isi kalori atau protein." };
  if (!inRange(kcal, 0, 10000)) return { error: "Kalori harus antara 0–10.000." };
  if (!inRange(protein, 0, 600)) return { error: "Protein harus antara 0–600 g." };
  if (kcal != null) await upsertDaily(user.username, day, "kcal", Math.round(kcal));
  if (protein != null) await upsertDaily(user.username, day, "protein_g", Math.round(protein));
  return done("Catatan makan tersimpan.");
}

export async function saveActivity(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = dayOf(fd);
  if (!day) return { error: "Tanggal tidak valid." };
  const v = {
    burned_kcal: num(fd, "burned_kcal"),
    steps: num(fd, "steps"),
    sleep_h: num(fd, "sleep_h"),
    resting_hr: num(fd, "resting_hr"),
  };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  // Kalori dari ringkasan makan Huawei bisa ikut terkirim dari halaman upload.
  const kcal = num(fd, "kcal");
  const protein = num(fd, "protein");
  if (Object.values(v).every((x) => x == null) && !note && kcal == null && protein == null) return { error: "Isi minimal satu data." };
  if (!inRange(v.burned_kcal, 0, 10000)) return { error: "Kalori terbakar harus 0–10.000." };
  if (!inRange(v.steps, 0, 100000)) return { error: "Langkah harus 0–100.000." };
  if (!inRange(v.sleep_h, 0, 24)) return { error: "Jam tidur harus 0–24." };
  if (!inRange(v.resting_hr, 25, 150)) return { error: "Detak istirahat harus 25–150." };
  if (!inRange(kcal, 0, 10000) || !inRange(protein, 0, 600)) return { error: "Kalori/protein tidak masuk akal." };
  for (const [k, x] of Object.entries(v)) {
    if (x != null) await upsertDaily(user.username, day, k as DailyCol, k === "sleep_h" ? x : Math.round(x));
  }
  if (kcal != null) await upsertDaily(user.username, day, "kcal", Math.round(kcal));
  if (protein != null) await upsertDaily(user.username, day, "protein_g", Math.round(protein));
  if (note) await upsertDaily(user.username, day, "note", note);
  return done("Data harian tersimpan.");
}

export async function saveCardio(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = dayOf(fd);
  const kind = String(fd.get("kind") || "");
  const duration = num(fd, "duration_min");
  const v = {
    active_kcal: num(fd, "active_kcal"),
    avg_hr: num(fd, "avg_hr"),
    training_load: num(fd, "training_load"),
    aerobic_te: num(fd, "aerobic_te"),
    recovery_h: num(fd, "recovery_h"),
  };
  const start = String(fd.get("start_time") || "").trim() || null;
  if (!day) return { error: "Tanggal tidak valid." };
  if (!(kind in JENIS_KARDIO)) return { error: "Pilih jenis olahraga." };
  if (duration == null || !inRange(duration, 1, 600)) return { error: "Durasi harus 1–600 menit." };
  if (!inRange(v.active_kcal, 0, 5000) || !inRange(v.avg_hr, 30, 230) || !inRange(v.training_load, 0, 1000) || !inRange(v.aerobic_te, 0, 5) || !inRange(v.recovery_h, 0, 120)) {
    return { error: "Ada angka yang tidak masuk akal. Cek lagi." };
  }
  if (start && !/^\d{2}:\d{2}$/.test(start)) return { error: "Jam mulai pakai format HH:MM." };
  const id = Number(fd.get("id")) || null;
  await q(
    id
      ? `UPDATE cardio SET day=$2, start_time=$3, kind=$4, duration_min=$5, active_kcal=$6, avg_hr=$7, training_load=$8, aerobic_te=$9, recovery_h=$10
          WHERE id=$11 AND username=$1`
      : `INSERT INTO cardio (username, day, start_time, kind, duration_min, active_kcal, avg_hr, training_load, aerobic_te, recovery_h)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      user.username, day, start, kind, duration,
      v.active_kcal == null ? null : Math.round(v.active_kcal),
      v.avg_hr == null ? null : Math.round(v.avg_hr),
      v.training_load == null ? null : Math.round(v.training_load),
      v.aerobic_te, v.recovery_h,
      ...(id ? [id] : []),
    ],
  );
  return done(`${JENIS_KARDIO[kind]} ${Math.round(duration)} menit ${id ? "diperbarui" : "tersimpan"}.`);
}

const KOMP = ["weight_kg", "bmi", "fat_pct", "fat_kg", "smm_pct", "smm_kg", "muscle_pct", "muscle_kg", "water_pct", "water_kg", "vfat", "bmr_kcal"] as const;

export async function saveBodyComp(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isPremium(user)) return { error: PREMIUM_ERROR };
  const day = dayOf(fd);
  if (!day) return { error: "Tanggal tidak valid." };
  const v = Object.fromEntries(KOMP.map((k) => [k, num(fd, k)])) as Record<(typeof KOMP)[number], number | null>;
  if (v.weight_kg == null || !inRange(v.weight_kg, 30, 300)) return { error: "Berat wajib diisi (30–300 kg)." };
  if (Object.values(v).some((x) => x != null && (!Number.isFinite(x) || x < 0))) return { error: "Ada angka yang tidak valid." };
  for (const k of ["fat_pct", "smm_pct", "muscle_pct", "water_pct"] as const) {
    if (!inRange(v[k], 0, 100)) return { error: "Persentase harus 0–100." };
  }
  const id = Number(fd.get("id")) || null;
  // Label status OKOK (hanya dari hasil baca screenshot). Disaring: kunci yang dikenal, teks pendek.
  let labels: string | null | undefined = undefined; // undefined = tidak diubah
  if (fd.has("labels")) {
    try {
      const raw = JSON.parse(String(fd.get("labels") || "null")) as Record<string, unknown> | null;
      const clean = Object.fromEntries(
        Object.entries(raw ?? {}).filter(([k, x]) => (KOMP as readonly string[]).includes(k) && typeof x === "string" && x.length <= 20),
      );
      labels = Object.keys(clean).length ? JSON.stringify(clean) : null;
    } catch {
      labels = null;
    }
  }
  if (id) {
    await q(
      `UPDATE body_comp SET day = $2, ${KOMP.map((k, i) => `${k} = $${i + 3}`).join(", ")} WHERE id = $${KOMP.length + 3} AND username = $1`,
      [user.username, day, ...KOMP.map((k) => v[k]), id],
    );
    if (labels !== undefined) await q(`UPDATE body_comp SET labels = $3 WHERE id = $1 AND username = $2`, [id, user.username, labels]);
  } else {
    await q(
      `INSERT INTO body_comp (username, day, ${KOMP.join(", ")}, labels) VALUES ($1, $2, ${KOMP.map((_, i) => `$${i + 3}`).join(", ")}, $${KOMP.length + 3})`,
      [user.username, day, ...KOMP.map((k) => v[k]), labels ?? null],
    );
  }
  // Tinggi dari OKOK mengisi profil kalau masih kosong (dipakai BMI & BMR).
  const height = num(fd, "height_cm");
  if (height != null && inRange(height, 100, 250)) {
    await q(`UPDATE users SET height_cm = $2 WHERE username = $1 AND height_cm IS NULL`, [user.username, Math.round(height)]);
  }
  // Berat dari timbangan lengkap juga jadi berat harian hari itu.
  await upsertDaily(user.username, day, "weight_kg", v.weight_kg);
  return done(id ? "Body comp diperbarui." : "Body comp tersimpan.");
}

/** Ubah semua isi catatan harian satu tanggal sekaligus. Kolom yang dikosongkan jadi kosong. */
export async function updateDailyLog(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = dayOf(fd);
  if (!day) return { error: "Tanggal tidak valid." };
  const v = {
    weight_kg: num(fd, "weight_kg"),
    kcal: num(fd, "kcal"),
    protein_g: num(fd, "protein_g"),
    burned_kcal: num(fd, "burned_kcal"),
    steps: num(fd, "steps"),
    sleep_h: num(fd, "sleep_h"),
    resting_hr: num(fd, "resting_hr"),
  };
  if (!inRange(v.weight_kg, 30, 300)) return { error: "Berat harus antara 30–300 kg." };
  if (!inRange(v.kcal, 0, 10000) || !inRange(v.burned_kcal, 0, 10000)) return { error: "Kalori harus 0–10.000." };
  if (!inRange(v.protein_g, 0, 600)) return { error: "Protein harus 0–600 g." };
  if (!inRange(v.steps, 0, 100000)) return { error: "Langkah harus 0–100.000." };
  if (!inRange(v.sleep_h, 0, 24)) return { error: "Jam tidur harus 0–24." };
  if (!inRange(v.resting_hr, 25, 150)) return { error: "Detak istirahat harus 25–150." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  const r = (x: number | null) => (x == null ? null : Math.round(x));
  await q(
    `INSERT INTO daily_log (username, day, weight_kg, kcal, protein_g, burned_kcal, steps, sleep_h, resting_hr, note, gym, rest_day)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (username, day) DO UPDATE SET weight_kg=EXCLUDED.weight_kg, kcal=EXCLUDED.kcal, protein_g=EXCLUDED.protein_g,
       burned_kcal=EXCLUDED.burned_kcal, steps=EXCLUDED.steps, sleep_h=EXCLUDED.sleep_h, resting_hr=EXCLUDED.resting_hr,
       note=EXCLUDED.note, gym=EXCLUDED.gym, rest_day=EXCLUDED.rest_day, updated_at=now()`,
    [user.username, day, v.weight_kg, r(v.kcal), r(v.protein_g), r(v.burned_kcal), r(v.steps), v.sleep_h, r(v.resting_hr), note, fd.get("gym") === "on", fd.get("rest_day") === "on"],
  );
  return done("Catatan harian diperbarui.");
}

export async function setDayFlag(flag: "gym" | "rest_day", value: boolean) {
  const user = await requireUser();
  await upsertDaily(user.username, todayJakarta(), flag, value);
  revalidatePath("/", "layout");
}

export async function deleteCardio(id: number) {
  const user = await requireUser();
  await q(`DELETE FROM cardio WHERE id = $1 AND username = $2`, [id, user.username]);
  revalidatePath("/", "layout");
}

export async function deleteBodyComp(id: number) {
  const user = await requireUser();
  await q(`DELETE FROM body_comp WHERE id = $1 AND username = $2`, [id, user.username]);
  revalidatePath("/", "layout");
}

export async function saveProfile(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const sex = String(fd.get("sex") || "") || null;
  const birthYear = num(fd, "birth_year");
  const height = num(fd, "height_cm");
  const kcal = num(fd, "kcal_target");
  const protein = num(fd, "protein_target");
  const ms = num(fd, "milestone_pct");
  const move = num(fd, "move_target_kcal");
  const year = Number(todayJakarta().slice(0, 4));
  if (sex && sex !== "L" && sex !== "P") return { error: "Jenis kelamin tidak valid." };
  if (!inRange(birthYear, year - 100, year - 10)) return { error: "Tahun lahir tidak valid." };
  if (!inRange(height, 100, 230)) return { error: "Tinggi harus 100–230 cm." };
  if (kcal == null || !inRange(kcal, 1000, 5000)) return { error: "Target kalori harus 1.000–5.000." };
  if (protein == null || !inRange(protein, 30, 400)) return { error: "Target protein harus 30–400 g." };
  if (ms == null || !inRange(ms, 1, 50)) return { error: "Milestone harus 1–50%." };
  if (move == null || !inRange(move, 50, 3000)) return { error: "Target kalori aktif harus 50–3.000." };
  // Protein tetap "otomatis" kalau angkanya sama dengan rumus, atau tidak disentuh (tinggi boleh berubah)
  const p = Math.round(protein);
  const proteinCustom = !height ? true : p === autoProtein(height) ? false : !(!user.protein_custom && p === user.protein_target);
  await q(
    `UPDATE users SET sex = $2, birth_year = $3, height_cm = $4, kcal_target = $5, protein_target = $6, milestone_pct = $7, move_target_kcal = $8, protein_custom = $9 WHERE username = $1`,
    [user.username, sex, birthYear, height, Math.round(kcal), Math.round(protein), ms, Math.round(move), proteinCustom],
  );
  return done("Profil tersimpan.");
}

/** Dari kalkulator kalori: simpan hasil hitungan sebagai target kalori harian. */
export async function setKcalTarget(kcal: number): Promise<FormState> {
  const user = await requireUser();
  if (!Number.isFinite(kcal) || kcal < 1000 || kcal > 5000) return { error: "Target kalori harus 1.000–5.000." };
  await q(`UPDATE users SET kcal_target = $2 WHERE username = $1`, [user.username, Math.round(kcal)]);
  return done(`Target kalori jadi ${Math.round(kcal).toLocaleString("id-ID")} kcal/hari.`);
}

/* ---------------- Minum air ---------------- */

export async function addWater(ml: number): Promise<FormState> {
  const user = await requireUser();
  if (!Number.isFinite(ml) || ml < 20 || ml > 2000) return { error: "Jumlah minum 20–2.000 ml." };
  await q(`INSERT INTO water_log (username, day, ml) VALUES ($1, $2, $3)`, [user.username, todayJakarta(), Math.round(ml)]);
  return done(`+${Math.round(ml)} ml`);
}

export async function deleteWater(id: number): Promise<FormState> {
  const user = await requireUser();
  await q(`DELETE FROM water_log WHERE id = $1 AND username = $2`, [id, user.username]);
  return done("Dihapus.");
}

export async function saveWaterSettings(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const target = num(fd, "water_target_ml");
  const glass = num(fd, "glass_ml");
  if (target == null || !inRange(target, 500, 6000)) return { error: "Target minum 500–6.000 ml." };
  if (glass == null || !inRange(glass, 50, 1500)) return { error: "Ukuran gelas 50–1.500 ml." };
  await q(`UPDATE users SET water_target_ml = $2, glass_ml = $3 WHERE username = $1`, [user.username, Math.round(target), Math.round(glass)]);
  return done("Pengaturan minum tersimpan.");
}
