"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ACTIVITY, bmr } from "@/lib/calc";
import { q } from "@/lib/db";
import { todayJakarta } from "@/lib/dates";
import type { FormState } from "./auth";

const num = (fd: FormData, k: string) => {
  const s = String(fd.get(k) ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Target kalori awal: BMR (Mifflin-St Jeor) × faktor aktivitas − 500, minimal 1.500 (pria) / 1.200 (wanita). */
function suggestTarget(kg: number, cm: number, age: number, sex: "L" | "P", act: number) {
  const tdee = bmr(kg, cm, age, sex) * (ACTIVITY[act]?.f ?? 1.375);
  return Math.max(sex === "L" ? 1500 : 1200, Math.round((tdee - 500) / 10) * 10);
}

/** Isian awal setelah login pertama: jenis kelamin, umur, tinggi, berat (+ tingkat aktivitas). */
export async function saveOnboarding(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.must_change_password) redirect("/ganti-password");
  const sex = String(fd.get("sex") || "");
  const age = num(fd, "age");
  const cm = num(fd, "height_cm");
  const kg = num(fd, "weight");
  const act = Number(fd.get("act") ?? 1);
  if (sex !== "L" && sex !== "P") return { error: "Pilih jenis kelamin." };
  if (age == null || age < 12 || age > 90) return { error: "Umur harus 12–90 tahun." };
  if (cm == null || cm < 100 || cm > 230) return { error: "Tinggi harus 100–230 cm." };
  if (kg == null || kg < 30 || kg > 300) return { error: "Berat harus 30–300 kg." };
  if (!(act >= 0 && act < ACTIVITY.length)) return { error: "Pilih tingkat aktivitas." };

  const today = todayJakarta();
  const birthYear = Number(today.slice(0, 4)) - Math.round(age);
  const target = suggestTarget(kg, cm, Math.round(age), sex, act);
  // Target kalori hanya diisi otomatis kalau masih nilai bawaan (2.050); yang sudah diatur sendiri tidak ditimpa.
  await q(
    `UPDATE users SET sex = $2, birth_year = $3, height_cm = $4, kcal_target = CASE WHEN kcal_target = 2050 THEN $5 ELSE kcal_target END WHERE username = $1`,
    [user.username, sex, birthYear, cm, target],
  );
  await q(
    `INSERT INTO daily_log (username, day, weight_kg) VALUES ($1, $2, $3)
     ON CONFLICT (username, day) DO UPDATE SET weight_kg = EXCLUDED.weight_kg, updated_at = now()`,
    [user.username, today, kg],
  );
  redirect("/?mulai=1");
}
