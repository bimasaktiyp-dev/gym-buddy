"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createToken, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/session";

export type FormState = { error?: string; ok?: string };

const MAKS_GAGAL = 5;
const KUNCI_MENIT = 15;

type LoginRow = { username: string; password_hash: string; failed_count: number; locked_until: string | Date | null };

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const username = String(fd.get("username") || "").toLowerCase().trim();
  const password = String(fd.get("password") || "");
  if (!username || !password) return { error: "Username dan password wajib diisi." };

  const [user] = await q<LoginRow>(
    `SELECT username, password_hash, failed_count, locked_until FROM users WHERE username = $1`,
    [username],
  );
  if (!user) return { error: "Username atau password salah." };

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    const sisa = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60_000);
    return { error: `Terlalu banyak percobaan gagal. Coba lagi ${sisa} menit lagi.` };
  }

  if (!verifyPassword(password, user.password_hash)) {
    const gagal = user.failed_count + 1;
    if (gagal >= MAKS_GAGAL) {
      await q(
        `UPDATE users SET failed_count = 0, locked_until = now() + ($2 || ' minutes')::interval WHERE username = $1`,
        [username, String(KUNCI_MENIT)],
      );
      return { error: `Password salah ${MAKS_GAGAL}x. Akun dikunci ${KUNCI_MENIT} menit.` };
    }
    await q(`UPDATE users SET failed_count = $2 WHERE username = $1`, [username, gagal]);
    return { error: `Username atau password salah. (${MAKS_GAGAL - gagal} percobaan tersisa)` };
  }

  await q(`UPDATE users SET failed_count = 0, locked_until = NULL WHERE username = $1`, [username]);
  (await cookies()).set(SESSION_COOKIE, createToken(username), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function gantiPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const lama = String(fd.get("lama") || "");
  const baru = String(fd.get("baru") || "");
  const ulang = String(fd.get("ulang") || "");
  if (!lama || !baru) return { error: "Semua kolom wajib diisi." };
  if (baru.length < 8) return { error: "Password baru minimal 8 karakter." };
  if (baru !== ulang) return { error: "Ulangi password baru tidak sama." };
  if (baru === lama) return { error: "Password baru harus beda dari password lama." };

  const [row] = await q<{ password_hash: string }>(`SELECT password_hash FROM users WHERE username = $1`, [user.username]);
  if (!row || !verifyPassword(lama, row.password_hash)) return { error: "Password lama salah." };

  await q(`UPDATE users SET password_hash = $2, must_change_password = false WHERE username = $1`, [
    user.username,
    hashPassword(baru),
  ]);
  redirect("/");
}
