"use server";

import { setPremium } from "./premium";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMaster, requireUser } from "@/lib/auth";
import { MAX_BUDDIES, slotsUsed } from "@/lib/buddy";
import { q } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { FormState } from "./auth";

const done = (ok: string): FormState => {
  revalidatePath("/", "layout");
  return { ok };
};

type Link = { id: number; from_user: string; to_user: string; status: string };

async function activeLinkBetween(a: string, b: string) {
  const [row] = await q<Link>(
    `SELECT id, from_user, to_user, status FROM buddy_link
      WHERE status IN ('pending', 'accepted') AND ((from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1))`,
    [a, b],
  );
  return row ?? null;
}

async function createInvite(from: string, to: string): Promise<string | null> {
  if (from === to) return "Tidak bisa mengundang diri sendiri.";
  const [target] = await q<{ display_name: string }>(`SELECT display_name FROM users WHERE username = $1`, [to]);
  if (!target) return "Anggota tidak ditemukan.";
  const link = await activeLinkBetween(from, to);
  if (link?.status === "accepted") return `${target.display_name} sudah jadi gym buddy kamu.`;
  if (link?.from_user === from) return `Undangan ke ${target.display_name} masih menunggu jawaban.`;
  if (link) return `${target.display_name} sudah mengundang kamu. Terima saja undangannya di atas.`;
  if ((await slotsUsed(from)) >= MAX_BUDDIES) return `Maksimal ${MAX_BUDDIES} gym buddy (termasuk undangan yang menunggu).`;
  await q(`INSERT INTO buddy_link (from_user, to_user) VALUES ($1, $2)`, [from, to]);
  return null;
}

export async function inviteBuddy(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const to = String(fd.get("to") || "").toLowerCase().trim();
  if (!to) return { error: "Pilih anggota yang mau diundang." };
  const err = await createInvite(me.username, to);
  return err ? { error: err } : done("Undangan terkirim. Tunggu dia menyetujui.");
}

export async function respondInvite(id: number, accept: boolean): Promise<FormState> {
  const me = await requireUser();
  const [link] = await q<Link>(`SELECT id, from_user, to_user, status FROM buddy_link WHERE id = $1`, [id]);
  if (!link || link.to_user !== me.username || link.status !== "pending") return { error: "Undangan tidak ditemukan." };
  if (accept) {
    const [mine] = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM buddy_link WHERE status = 'accepted' AND (from_user = $1 OR to_user = $1)`,
      [me.username],
    );
    if (Number(mine?.n ?? 0) >= MAX_BUDDIES) return { error: `Kamu sudah punya ${MAX_BUDDIES} gym buddy. Hapus salah satu dulu.` };
  }
  await q(`UPDATE buddy_link SET status = $2, responded_at = now() WHERE id = $1`, [id, accept ? "accepted" : "declined"]);
  return done(accept ? "Sekarang kalian gym buddy!" : "Undangan ditolak.");
}

export async function cancelInvite(id: number): Promise<FormState> {
  const me = await requireUser();
  await q(`DELETE FROM buddy_link WHERE id = $1 AND from_user = $2 AND status = 'pending'`, [id, me.username]);
  return done("Undangan dibatalkan.");
}

export async function removeBuddy(id: number): Promise<FormState> {
  const me = await requireUser();
  await q(`UPDATE buddy_link SET status = 'removed', responded_at = now() WHERE id = $1 AND status = 'accepted' AND (from_user = $2 OR to_user = $2)`, [
    id,
    me.username,
  ]);
  return done("Gym buddy dihapus.");
}

/* ---------------- Khusus master ---------------- */

export async function addMember(_p: FormState, fd: FormData): Promise<FormState> {
  const master = await requireMaster();
  const username = String(fd.get("username") || "").toLowerCase().trim();
  const name = String(fd.get("display_name") || "").trim();
  const password = String(fd.get("password") || "");
  const sex = String(fd.get("sex") || "");
  const invite = fd.get("invite") === "on";
  const premium = String(fd.get("premium") || "free");
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(username)) return { error: "Username 3–20 huruf kecil/angka/_, diawali huruf." };
  if (name.length < 2 || name.length > 30) return { error: "Nama tampilan 2–30 karakter." };
  if (password.length < 8) return { error: "Password awal minimal 8 karakter." };
  if (sex && sex !== "L" && sex !== "P") return { error: "Jenis kelamin tidak valid." };
  const [ada] = await q(`SELECT 1 FROM users WHERE username = $1`, [username]);
  if (ada) return { error: `Username "${username}" sudah dipakai.` };
  const [n] = await q<{ n: number }>(`SELECT count(*)::int AS n FROM users`);
  if (Number(n?.n ?? 0) >= 30) return { error: "Batas 30 akun tercapai." };

  await q(
    `INSERT INTO users (username, display_name, password_hash, must_change_password, sex) VALUES ($1, $2, $3, true, $4)`,
    [username, name, hashPassword(password), sex || null],
  );
  let note = "";
  if (premium !== "free") {
    const r = await setPremium(username, premium);
    note += r.error ? ` (Premium belum aktif: ${r.error})` : ` ${r.ok}`;
  }
  if (invite) {
    const err = await createInvite(master.username, username);
    note += err ? ` (Undangan buddy belum terkirim: ${err})` : " Undangan gym buddy juga sudah dikirim.";
  }
  return done(`Akun ${name} (@${username}) dibuat. Kasih tahu password awalnya; dia wajib ganti saat login pertama.${note}`);
}

export async function resetMemberPassword(_p: FormState, fd: FormData): Promise<FormState> {
  const master = await requireMaster();
  const username = String(fd.get("username") || "");
  const password = String(fd.get("password") || "");
  if (username === master.username) return { error: "Untuk akun sendiri, pakai menu Ganti password." };
  if (password.length < 8) return { error: "Password sementara minimal 8 karakter." };
  const [u] = await q<{ display_name: string }>(`SELECT display_name FROM users WHERE username = $1`, [username]);
  if (!u) return { error: "Anggota tidak ditemukan." };
  await q(`UPDATE users SET password_hash = $2, must_change_password = true, failed_count = 0, locked_until = NULL WHERE username = $1`, [
    username,
    hashPassword(password),
  ]);
  return done(`Password ${u.display_name} direset. Dia wajib ganti saat login berikutnya.`);
}

export async function setAiLimit(_p: FormState, fd: FormData): Promise<FormState> {
  await requireMaster();
  const username = String(fd.get("username") || "");
  const raw = String(fd.get("limit") ?? "").trim();
  const limit = raw === "" ? null : Number(raw);
  if (limit != null && (!Number.isInteger(limit) || limit < 0 || limit > 50)) return { error: "Batas 0–50 foto per hari (kosongkan = tanpa batas)." };
  const rows = await q(`UPDATE users SET ai_daily_limit = $2 WHERE username = $1 RETURNING username`, [username, limit]);
  if (!rows.length) return { error: "Akun tidak ditemukan." };
  return done(limit == null ? "Tanpa batas." : `Batas diset ${limit} foto/hari.`);
}

/** Tabel berisi data pribadi anggota; semua ikut dihapus saat akunnya dihapus. ai_usage sengaja disimpan (catatan biaya). */
const DATA_ANGGOTA = ["daily_log", "body_comp", "cardio", "water_log", "waist_log", "gym_session", "gym_template", "food_log", "food_fav", "premium_request"] as const;

/** Hapus anggota beserta semua datanya (permanen). Konfirmasi: ketik ulang username-nya. */
export async function deleteMember(_p: FormState, fd: FormData): Promise<FormState> {
  const master = await requireMaster();
  const username = String(fd.get("username") || "");
  const konfirmasi = String(fd.get("konfirmasi") || "").trim().toLowerCase();
  if (username === master.username) return { error: "Akun master tidak bisa dihapus." };
  const [u] = await q<{ display_name: string; role: string }>(`SELECT display_name, role FROM users WHERE username = $1`, [username]);
  if (!u) return { error: "Akun tidak ditemukan." };
  if (u.role === "master") return { error: "Akun master tidak bisa dihapus." };
  if (konfirmasi !== username) return { error: `Ketik "${username}" untuk konfirmasi.` };

  for (const t of DATA_ANGGOTA) await q(`DELETE FROM ${t} WHERE username = $1`, [username]);
  await q(`DELETE FROM buddy_link WHERE from_user = $1 OR to_user = $1`, [username]);
  await q(`DELETE FROM users WHERE username = $1`, [username]);
  revalidatePath("/", "layout");
  // Baris anggota ini hilang dari halaman, jadi pesan suksesnya ditampilkan di atas lewat query.
  redirect(`/anggota?dihapus=${encodeURIComponent(`${u.display_name} (@${username})`)}`);
}
