"use server";

import { revalidatePath } from "next/cache";
import { requireMaster, requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { addMonths, todayJakarta } from "@/lib/dates";
import { DURASI, FOREVER, isPremium, normalizeWa } from "@/lib/premium";
import type { FormState } from "./auth";

/** Member free minta akses premium ke master. */
export async function requestPremium(): Promise<FormState> {
  const user = await requireUser();
  if (isPremium(user)) return { ok: "Akun kamu sudah Premium." };
  const [ada] = await q(`SELECT 1 FROM premium_request WHERE username = $1 AND status = 'pending'`, [user.username]);
  if (!ada) await q(`INSERT INTO premium_request (username) VALUES ($1)`, [user.username]);
  revalidatePath("/", "layout");
  return { ok: "Permintaan terkirim. Tunggu master menyetujui ya." };
}

/**
 * Master mengatur premium seorang member.
 * durasi: "1" | "3" | "6" | "12" (bulan, ditambah dari tanggal habis kalau masih aktif) | "forever" | "free".
 */
export async function setPremium(username: string, durasi: string): Promise<FormState> {
  await requireMaster();
  const [u] = await q<{ premium_until: string | null; display_name: string; role: string }>(`SELECT premium_until, display_name, role FROM users WHERE username = $1`, [username]);
  if (!u) return { error: "Akun tidak ditemukan." };
  if (u.role === "master") return { error: "Master selalu Premium." };
  const today = todayJakarta();
  let until: string | null;
  if (durasi === "free") until = null;
  else if (durasi === "forever") until = FOREVER;
  else {
    const n = Number(durasi);
    if (!(DURASI as readonly number[]).includes(n)) return { error: "Durasi tidak valid." };
    // Perpanjang dari tanggal habis kalau masih aktif; kalau sudah lewat / free, mulai hari ini
    const from = u.premium_until && u.premium_until !== FOREVER && u.premium_until >= today ? u.premium_until : today;
    until = addMonths(from, n);
  }
  await q(`UPDATE users SET premium_until = $2, premium_set = true WHERE username = $1`, [username, until]);
  await q(`UPDATE premium_request SET status = $2, handled_at = now() WHERE username = $1 AND status = 'pending'`, [username, until ? "approved" : "rejected"]);
  revalidatePath("/", "layout");
  const [y, m, d] = (until ?? "").split("-");
  return {
    ok: !until ? `${u.display_name} sekarang Free.` : until === FOREVER ? `${u.display_name} Premium tanpa batas.` : `${u.display_name} Premium sampai ${d}/${m}/${y}.`,
  };
}

export async function rejectPremium(username: string) {
  await requireMaster();
  await q(`UPDATE premium_request SET status = 'rejected', handled_at = now() WHERE username = $1 AND status = 'pending'`, [username]);
  revalidatePath("/", "layout");
}

/** Nomor WhatsApp master untuk tombol "Hubungi master" (boleh dikosongkan). */
export async function saveMasterWa(_p: FormState, fd: FormData): Promise<FormState> {
  const master = await requireMaster();
  const raw = String(fd.get("master_wa") ?? "").trim();
  const wa = raw ? normalizeWa(raw) : null;
  if (raw && !wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx" };
  await q(`UPDATE users SET master_wa = $2 WHERE username = $1`, [master.username, wa]);
  revalidatePath("/", "layout");
  return { ok: wa ? `Nomor WhatsApp disimpan (+${wa}).` : "Nomor WhatsApp dihapus." };
}
