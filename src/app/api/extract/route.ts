import { getCurrentUser } from "@/lib/auth";
import { aiQuota } from "@/lib/buddy";
import { q } from "@/lib/db";
import { todayJakarta } from "@/lib/dates";
import { extractFromImage } from "@/lib/extract";
import { isPremium, PREMIUM_ERROR } from "@/lib/premium";

export const maxDuration = 60;

const TIPE = ["image/jpeg", "image/png", "image/webp"] as const;
type Tipe = (typeof TIPE)[number];

/** Terima gambar (base64), kembalikan angka hasil bacaan AI. Gambar tidak disimpan. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false, error: "Belum login." }, { status: 401 });
  if (!isPremium(user)) return Response.json({ ok: false, error: PREMIUM_ERROR }, { status: 403 });

  const body = (await req.json().catch(() => null)) as { image?: string; mediaType?: string } | null;
  if (!body?.image || !TIPE.includes(body.mediaType as Tipe)) {
    return Response.json({ ok: false, error: "Gambar tidak valid." }, { status: 400 });
  }
  if (body.image.length > 6_000_000) {
    return Response.json({ ok: false, error: "Gambar terlalu besar." }, { status: 413 });
  }
  const quota = await aiQuota(user);
  if (quota.left === 0) {
    return Response.json(
      { ok: false, error: `Jatah baca foto AI hari ini sudah habis (${quota.limit} foto). Isi manual dulu, atau minta master menaikkan batas.` },
      { status: 429 },
    );
  }
  const result = await extractFromImage(body.image, body.mediaType as Tipe, todayJakarta());
  for (const u of result.usage ?? []) {
    await q(`INSERT INTO ai_usage (username, model, kind, input_tokens, output_tokens) VALUES ($1, $2, $3, $4, $5)`, [
      user.username,
      u.model,
      result.ok ? result.data.kind : "gagal",
      u.input,
      u.output,
    ]).catch(() => {}); // pencatatan biaya tidak boleh menggagalkan upload
  }
  const { usage: _usage, ...publik } = result;
  void _usage;
  return Response.json(publik, { status: result.ok ? 200 : 502 });
}
