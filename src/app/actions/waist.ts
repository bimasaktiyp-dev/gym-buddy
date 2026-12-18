"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { isValidDay, todayJakarta } from "@/lib/dates";
import type { FormState } from "./auth";

/** Simpan (atau ubah bila ada id) lingkar perut dalam cm. Terima koma sebagai desimal. */
export async function saveWaist(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = String(fd.get("day") || todayJakarta());
  const cm = Number(String(fd.get("cm") ?? "").trim().replace(",", "."));
  if (!isValidDay(day) || day > todayJakarta()) return { error: "Tanggal tidak valid." };
  if (!Number.isFinite(cm) || cm < 40 || cm > 250) return { error: "Lingkar perut harus antara 40–250 cm." };
  const id = Number(fd.get("id")) || null;
  if (id) {
    await q(`UPDATE waist_log SET day = $3, cm = $4 WHERE id = $1 AND username = $2`, [id, user.username, day, cm]);
  } else {
    await q(`INSERT INTO waist_log (username, day, cm) VALUES ($1, $2, $3)`, [user.username, day, cm]);
  }
  revalidatePath("/", "layout");
  return { ok: `Lingkar perut ${cm.toLocaleString("id-ID")} cm ${id ? "diperbarui" : "tersimpan"}.` };
}

export async function deleteWaist(id: number) {
  const user = await requireUser();
  await q(`DELETE FROM waist_log WHERE id = $1 AND username = $2`, [id, user.username]);
  revalidatePath("/", "layout");
}
