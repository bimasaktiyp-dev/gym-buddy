import "server-only";
import { isMaster, requireUser, type User } from "./auth";
import { q } from "./db";
import { daysBetween, todayJakarta } from "./dates";

/**
 * Akun Free vs Premium. Premium aktif selama premium_until >= hari ini (WIB).
 * premium_until '9999-12-31' = tanpa batas. Master selalu premium.
 * Premium membuka: Komposisi tubuh (OKOK), Upload screenshot (AI), Saran menu, komposisi buddy.
 */
export const FOREVER = "9999-12-31";
export const DURASI = [1, 3, 6, 12] as const;

export type PremiumStatus = { premium: boolean; forever: boolean; until: string | null; daysLeft: number | null; expired: boolean };

export function premiumStatus(u: Pick<User, "role" | "username" | "premium_until">, today = todayJakarta()): PremiumStatus {
  if (isMaster(u)) return { premium: true, forever: true, until: null, daysLeft: null, expired: false };
  const until = u.premium_until;
  if (!until) return { premium: false, forever: false, until: null, daysLeft: null, expired: false };
  if (until === FOREVER) return { premium: true, forever: true, until, daysLeft: null, expired: false };
  const active = until >= today;
  return { premium: active, forever: false, until, daysLeft: active ? daysBetween(today, until) : null, expired: !active };
}

export const isPremium = (u: Pick<User, "role" | "username" | "premium_until">) => premiumStatus(u).premium;

/** Untuk server action fitur premium: kembalikan user, atau null kalau bukan premium. */
export async function premiumUser(): Promise<User | null> {
  const user = await requireUser();
  return isPremium(user) ? user : null;
}

export const PREMIUM_ERROR = "Fitur ini khusus akun Premium. Minta akses ke master dulu ya.";

/** Nomor WhatsApp master (diisi di Profil master) + nama, untuk tombol "Hubungi master". */
export async function masterContact() {
  const [m] = await q<{ display_name: string; master_wa: string | null }>(
    `SELECT display_name, master_wa FROM users WHERE role = 'master' OR username = 'bima' ORDER BY (role = 'master') DESC LIMIT 1`,
  );
  return { name: m?.display_name ?? "master", wa: m?.master_wa ?? null };
}

/** 08xx / +62xx / 62xx → 62xx (format wa.me). */
export function normalizeWa(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  if (d.startsWith("8")) d = `62${d}`;
  return /^62\d{8,13}$/.test(d) ? d : null;
}

export const waLink = (wa: string, text: string) => `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;

export async function pendingRequest(username: string) {
  const [r] = await q<{ id: number }>(`SELECT id FROM premium_request WHERE username = $1 AND status = 'pending' LIMIT 1`, [username]);
  return !!r;
}
