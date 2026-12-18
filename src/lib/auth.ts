import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { q } from "./db";
import { autoProtein } from "./calc";
import { SESSION_COOKIE, verifyToken } from "./session";

export type User = {
  username: string;
  display_name: string;
  must_change_password: boolean;
  sex: string | null;
  birth_year: number | null;
  height_cm: number | null;
  kcal_target: number;
  protein_target: number;
  milestone_pct: number;
  water_target_ml: number | null;
  glass_ml: number;
  move_target_kcal: number;
  role: string;
  ai_daily_limit: number | null;
  premium_until: string | null;
  protein_custom: boolean;
};

const KOLOM = `username, display_name, must_change_password, sex, birth_year, height_cm, kcal_target, protein_target, milestone_pct, water_target_ml, glass_ml, move_target_kcal, role, ai_daily_limit, premium_until, protein_custom`;

/** Target protein efektif: rumus otomatis kecuali user mengisi sendiri. */
const withProtein = (u: User): User => (!u.protein_custom && u.height_cm ? { ...u, protein_target: autoProtein(Number(u.height_cm)) } : u);

export async function getAllUsers(): Promise<User[]> {
  return (await q<User>(`SELECT ${KOLOM} FROM users ORDER BY created_at, username`)).map(withProtein);
}

/** Sekali per request (layout + halaman dulu masing-masing query sendiri). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const payload = verifyToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  const rows = await q<User>(`SELECT ${KOLOM} FROM users WHERE username = $1`, [payload.u]);
  return rows[0] ? withProtein(rows[0]) : null;
});

/** Wajib login. Kalau masih pakai password awal, dipaksa ganti dulu. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.must_change_password) redirect("/ganti-password");
  // Isian awal (jenis kelamin, umur, tinggi, berat) wajib sekali sebelum pakai aplikasi
  if (!user.sex || !user.birth_year || !user.height_cm) redirect("/mulai");
  return user;
}

export const isMaster = (u: { role: string; username: string }) => u.role === "master" || u.username === "bima";

/** Untuk halaman/aksi khusus master. */
export async function requireMaster() {
  const user = await requireUser();
  if (!isMaster(user)) redirect("/");
  return user;
}
