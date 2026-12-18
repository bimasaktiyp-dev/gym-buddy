"use server";

import { premiumUser, PREMIUM_ERROR } from "@/lib/premium";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { isValidDay, todayJakarta } from "@/lib/dates";
import { FOOD_BY_ID, MEALS, nutrition } from "@/lib/foods";
import type { FormState } from "./auth";

type LogRow = { food_id: number | null; name: string; qty: number; unit: string; grams: number | null; kcal: number; protein: number | null; fat: number | null; carb: number | null };

const toNum = (v: unknown) => {
  const s = String(v ?? "").trim().replace(",", ".");
  const n = Number(s);
  return s === "" || !Number.isFinite(n) ? null : n;
};
const validDay = (d: unknown) => {
  const day = String(d || todayJakarta());
  return isValidDay(day) && day <= todayJakarta() ? day : null;
};
const validMeal = (m: unknown) => (MEALS.some((x) => x.key === m) ? String(m) : null);

/** Total kalori makanan hari itu → kolom "kalori masuk" (dipakai dashboard, gauge, laporan). */
async function syncKcal(username: string, day: string) {
  const [r] = await q<{ n: number; kcal: number | null }>(`SELECT count(*)::int AS n, sum(kcal) AS kcal FROM food_log WHERE username = $1 AND day = $2`, [username, day]);
  const kcal = r.n > 0 ? Math.round(Number(r.kcal)) : null;
  await q(
    `INSERT INTO daily_log (username, day, kcal) VALUES ($1, $2, $3)
     ON CONFLICT (username, day) DO UPDATE SET kcal = EXCLUDED.kcal, updated_at = now()`,
    [username, day, kcal],
  );
}

async function insertLogs(username: string, day: string, meal: string, rows: LogRow[]) {
  for (const r of rows) {
    await q(
      `INSERT INTO food_log (username, day, meal, food_id, name, qty, unit, grams, kcal, protein, fat, carb)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [username, day, meal, r.food_id, r.name, r.qty, r.unit, r.grams, r.kcal, r.protein, r.fat, r.carb],
    );
  }
  await syncKcal(username, day);
  revalidatePath("/", "layout");
}

/** Baris catatan dari database makanan. Satuan: "porsi" atau "g" (gram/ml). */
function fromDb(foodId: number, qty: number, unit: string): LogRow | string {
  const f = FOOD_BY_ID.get(foodId);
  if (!f) return "Makanan tidak ditemukan.";
  const u = unit === "porsi" ? "porsi" : "g";
  if (!(qty > 0) || qty > (u === "porsi" ? 20 : 5000)) return u === "porsi" ? "Jumlah porsi 0,1–20." : `Berat 1–5.000 ${f.ml ? "ml" : "g"}.`;
  const n = nutrition(f, qty, u);
  return { food_id: f.id, name: f.n, qty, unit: u === "g" ? (f.ml ? "ml" : "g") : "porsi", grams: n.grams, kcal: n.kcal, protein: n.protein, fat: n.fat, carb: n.carb };
}

/** Baris catatan dari isian manual (nama + kcal, protein opsional). */
function fromManual(fd: FormData): LogRow | string {
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const kcal = toNum(fd.get("kcal"));
  const protein = toNum(fd.get("protein"));
  if (!name) return "Isi nama makanan.";
  if (kcal == null || kcal < 0 || kcal > 5000) return "Kalori 0–5.000 kcal.";
  if (protein != null && (protein < 0 || protein > 300)) return "Protein 0–300 g.";
  return { food_id: null, name, qty: 1, unit: "porsi", grams: null, kcal, protein, fat: null, carb: null };
}

/** Tambah makanan: dari database (food_id + jumlah + satuan) atau manual (nama + kcal). */
export async function addFood(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = validDay(fd.get("day"));
  const meal = validMeal(fd.get("meal"));
  if (!day) return { error: "Tanggal tidak valid." };
  if (!meal) return { error: "Pilih waktu makan." };
  const foodId = Number(fd.get("food_id")) || null;
  const row = foodId ? fromDb(foodId, toNum(fd.get("qty")) ?? 0, String(fd.get("unit"))) : fromManual(fd);
  if (typeof row === "string") return { error: row };
  await insertLogs(user.username, day, meal, [row]);
  let fav = "";
  if (fd.get("fav") === "on") {
    await saveFav(user.username, row);
    fav = " Juga disimpan ke favorit ⭐";
  }
  return { ok: `${row.name} +${Math.round(row.kcal).toLocaleString("id-ID")} kcal ditambahkan.${fav}` };
}

async function saveFav(username: string, row: LogRow) {
  const unit = row.unit === "porsi" ? "porsi" : "g";
  // Satu favorit per makanan+jumlah, supaya tidak dobel
  await q(`DELETE FROM food_fav WHERE username = $1 AND name = $2 AND qty = $3 AND unit = $4`, [username, row.name, row.qty, unit]);
  await q(`INSERT INTO food_fav (username, food_id, name, qty, unit, kcal, protein) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
    username,
    row.food_id,
    row.name,
    row.qty,
    unit,
    row.food_id ? null : row.kcal,
    row.food_id ? null : row.protein,
  ]);
}

/** Simpan makanan (dengan jumlah yang dipilih) ke favorit, tanpa mencatatnya. */
export async function addFav(foodId: number, qty: number, unit: string): Promise<FormState> {
  const user = await requireUser();
  const row = fromDb(foodId, qty, unit);
  if (typeof row === "string") return { error: row };
  await saveFav(user.username, row);
  revalidatePath("/makan");
  return { ok: `${row.name} disimpan ke favorit ⭐` };
}

export async function deleteFav(id: number) {
  const user = await requireUser();
  await q(`DELETE FROM food_fav WHERE id = $1 AND username = $2`, [id, user.username]);
  revalidatePath("/makan");
}

/** Tambah dari favorit sekali ketuk. */
export async function addFromFav(id: number, day: string, meal: string): Promise<FormState> {
  const user = await requireUser();
  const d = validDay(day);
  const m = validMeal(meal);
  if (!d || !m) return { error: "Tanggal / waktu makan tidak valid." };
  const [f] = await q<{ food_id: number | null; name: string; qty: number; unit: string; kcal: number | null; protein: number | null }>(
    `SELECT food_id, name, qty, unit, kcal, protein FROM food_fav WHERE id = $1 AND username = $2`,
    [id, user.username],
  );
  if (!f) return { error: "Favorit tidak ditemukan." };
  const row: LogRow | string = f.food_id
    ? fromDb(f.food_id, Number(f.qty), f.unit)
    : { food_id: null, name: f.name, qty: 1, unit: "porsi", grams: null, kcal: Number(f.kcal ?? 0), protein: f.protein == null ? null : Number(f.protein), fat: null, carb: null };
  if (typeof row === "string") return { error: row };
  await insertLogs(user.username, d, m, [row]);
  return { ok: `${row.name} +${Math.round(row.kcal).toLocaleString("id-ID")} kcal ditambahkan.` };
}

/** Tambah satu paket saran menu sekaligus. */
export async function addCombo(day: string, meal: string, items: { id: number; qty: number }[]): Promise<FormState> {
  if (!(await premiumUser())) return { error: PREMIUM_ERROR };
  const user = await requireUser();
  const d = validDay(day);
  const m = validMeal(meal);
  if (!d || !m) return { error: "Tanggal / waktu makan tidak valid." };
  const rows: LogRow[] = [];
  for (const it of items.slice(0, 8)) {
    const r = fromDb(Number(it.id), Number(it.qty), "porsi");
    if (typeof r === "string") return { error: r };
    rows.push(r);
  }
  if (!rows.length) return { error: "Paketnya kosong." };
  await insertLogs(user.username, d, m, rows);
  return { ok: `${rows.length} makanan ditambahkan (${Math.round(rows.reduce((a, r) => a + r.kcal, 0)).toLocaleString("id-ID")} kcal).` };
}

export async function deleteFood(id: number) {
  const user = await requireUser();
  const [r] = await q<{ day: string }>(`DELETE FROM food_log WHERE id = $1 AND username = $2 RETURNING day`, [id, user.username]);
  if (r) await syncKcal(user.username, r.day);
  revalidatePath("/", "layout");
}
