"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { isValidDay, todayJakarta } from "@/lib/dates";
import { FOOD_BY_ID, MEALS, nutrition } from "@/lib/foods";
import type { FormState } from "./auth";

const toNum = (v: unknown) => {
  const s = String(v ?? "").trim().replace(",", ".");
  const n = Number(s);
  return s === "" || !Number.isFinite(n) ? null : n;
};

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

/** Tambah makanan: dari database (food_id + jumlah + satuan) atau manual (nama + kcal). */
export async function addFood(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = String(fd.get("day") || todayJakarta());
  if (!isValidDay(day) || day > todayJakarta()) return { error: "Tanggal tidak valid." };
  const meal = String(fd.get("meal") ?? "");
  if (!MEALS.some((m) => m.key === meal)) return { error: "Pilih waktu makan." };

  const foodId = Number(fd.get("food_id")) || null;
  let row: { name: string; qty: number; unit: string; grams: number | null; kcal: number; protein: number | null; fat: number | null; carb: number | null };

  if (foodId) {
    const f = FOOD_BY_ID.get(foodId);
    if (!f) return { error: "Makanan tidak ditemukan." };
    const unit = fd.get("unit") === "g" ? "g" : "porsi";
    const qty = toNum(fd.get("qty"));
    const max = unit === "porsi" ? 20 : 5000;
    if (qty == null || qty <= 0 || qty > max) return { error: unit === "porsi" ? "Jumlah porsi 0,1–20." : `Berat 1–5.000 ${f.ml ? "ml" : "g"}.` };
    const n = nutrition(f, qty, unit);
    row = { name: f.n, qty, unit: unit === "g" ? (f.ml ? "ml" : "g") : "porsi", grams: n.grams, kcal: n.kcal, protein: n.protein, fat: n.fat, carb: n.carb };
  } else {
    const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    const kcal = toNum(fd.get("kcal"));
    const protein = toNum(fd.get("protein"));
    if (!name) return { error: "Isi nama makanan." };
    if (kcal == null || kcal < 0 || kcal > 5000) return { error: "Kalori 0–5.000 kcal." };
    if (protein != null && (protein < 0 || protein > 300)) return { error: "Protein 0–300 g." };
    row = { name, qty: 1, unit: "porsi", grams: null, kcal, protein, fat: null, carb: null };
  }

  await q(
    `INSERT INTO food_log (username, day, meal, food_id, name, qty, unit, grams, kcal, protein, fat, carb)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [user.username, day, meal, foodId, row.name, row.qty, row.unit, row.grams, row.kcal, row.protein, row.fat, row.carb],
  );
  await syncKcal(user.username, day);
  revalidatePath("/", "layout");
  return { ok: `${row.name} +${Math.round(row.kcal).toLocaleString("id-ID")} kcal ditambahkan.` };
}

export async function deleteFood(id: number) {
  const user = await requireUser();
  const [r] = await q<{ day: string }>(`DELETE FROM food_log WHERE id = $1 AND username = $2 RETURNING day`, [id, user.username]);
  if (r) await syncKcal(user.username, r.day);
  revalidatePath("/", "layout");
}
