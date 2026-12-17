import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const num = z.number().nullable();
const lbl = z.string().nullable();

export const ExtractSchema = z.object({
  kind: z.enum(["okok", "nutrition", "daily", "workout", "trainer_program", "unknown"]),
  okok: z
    .object({
      weight_kg: num,
      bmi: num,
      fat_pct: num,
      fat_kg: num,
      smm_pct: num,
      smm_kg: num,
      muscle_pct: num,
      muscle_kg: num,
      water_pct: num,
      water_kg: num,
      vfat: num,
      bmr_kcal: num,
      height_cm: num,
      labels: z
        .object({
          weight_kg: lbl, bmi: lbl, fat_pct: lbl, fat_kg: lbl, smm_pct: lbl, smm_kg: lbl,
          muscle_pct: lbl, muscle_kg: lbl, water_pct: lbl, water_kg: lbl, vfat: lbl, bmr_kcal: lbl,
        })
        .nullable(),
    })
    .nullable(),
  nutrition: z
    .object({
      day: z.string().nullable(),
      kcal_consumed: num,
      protein_g: num,
    })
    .nullable(),
  daily: z
    .object({
      day: z.string().nullable(),
      burned_kcal: num,
      steps: num,
      sleep_h: num,
      resting_hr: num,
    })
    .nullable(),
  workout: z
    .object({
      kind: z.enum(["tennis", "renang", "treadmill", "gym", "lari", "sepeda", "lainnya"]),
      day: z.string().nullable(),
      start_time: z.string().nullable(),
      duration_min: num,
      active_kcal: num,
      avg_hr: num,
      training_load: num,
      aerobic_te: num,
      recovery_h: num,
    })
    .nullable(),
  note: z.string(),
});

export type Extracted = z.infer<typeof ExtractSchema>;

const SYSTEM = `Kamu membaca screenshot aplikasi kesehatan dan mengubahnya jadi angka terstruktur. Jangan menebak: angka yang tidak terlihat jelas diisi null.

Jenis screenshot (isi "kind"):
- "okok": halaman Details aplikasi timbangan OKOK (Weight, BMI, Fat(%), Body fat weight, Skeletal muscle mass percentage, Skeletal muscle weight, Muscle Percent, Muscle weight, Water(%), Weight of water, V-fat, Metabolism). Isi objek "okok". Metabolism -> bmr_kcal. Skeletal muscle -> smm_pct/smm_kg. Muscle Percent/Muscle weight -> muscle_pct/muscle_kg. Height -> height_cm. Teks status kecil berwarna di bawah tiap angka (mis. Obese, High, Perfect, Normal, Low) salin apa adanya ke "labels" dengan kunci yang sama; null kalau tidak ada.
- "nutrition": ringkasan makan harian Huawei Health (Total consumed, Calorie deficit, Breakfast/Lunch/Dinner). kcal_consumed = angka "Total consumed" yang sudah dimakan (angka sebelum garis miring, BUKAN targetnya). protein_g hanya bila tertulis. day bila tanggal terlihat.
- "daily": ringkasan aktivitas harian Huawei Health / smartwatch, termasuk layar "Today" (cincin Move/Exercise/Stand, langkah, Heart, Sleep). Isi objek "daily":
  burned_kcal = kalori AKTIF hari itu: angka "Move" (contoh "158 /270 kcal" = 158, BUKAN target 270). Kalau hanya ada "Active calories" harian, pakai itu. JANGAN pakai kalori total yang sudah termasuk BMR.
  steps = langkah (contoh "1.809/10.000 steps" = 1809, BUKAN targetnya).
  sleep_h = tidur dalam jam desimal ("4 h 56 min" = 4.93).
  resting_hr = HANYA bila tertulis "Resting heart rate"/detak istirahat. "Heart rate 80 bpm" biasa (detak terakhir) BUKAN resting → null.
  day bila tanggal hari itu terlihat jelas; layar "Today" tanpa tanggal → null (dianggap hari ini). Tanggal kecil di kartu lain (mis. "15/12 Tennis") bukan tanggal layar.
- "workout": catatan olahraga Huawei Health / smartwatch. kind: tennis, renang (swimming), treadmill (indoor run/walk di treadmill), gym (strength training / functional training / latihan beban), lari (outdoor run), sepeda (cycling / indoor cycling), selain itu lainnya. duration_min = durasi dalam menit (contoh 03:05:06 = 185.1). active_kcal = "Active calories" (BUKAN kcal total). avg_hr = Avg heart rate. training_load = Training load. aerobic_te = Aerobic training stress / aerobic training effect. recovery_h = Recovery time dalam jam. day = tanggal (YYYY-MM-DD), start_time = jam mulai (HH:MM).
- "trainer_program": daftar latihan gym dari pelatih (belum diproses, cukup isi note).
- "unknown": selain itu.

Format angka: aplikasi Huawei memakai titik sebagai pemisah ribuan dan koma sebagai desimal ("1.296" = 1296, "3,6" = 3.6). Aplikasi OKOK memakai titik sebagai desimal ("125.90" = 125.9).
Objek yang tidak relevan diisi null. "note": satu kalimat singkat Bahasa Indonesia tentang apa yang terbaca atau apa yang tidak jelas.`;

export type Usage = { model: string; input: number; output: number };
export type ExtractResult = ({ ok: true; data: Extracted } | { ok: false; error: string }) & { usage?: Usage[] };

/** Model utama murah (Haiku: akurat di tes screenshot OKOK & Huawei), cadangan bila gagal baca. */
export const PRIMARY_MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
export const FALLBACK_MODEL = process.env.CLAUDE_FALLBACK_MODEL || "claude-sonnet-5-5";

export async function extractFromImage(base64: string, mediaType: "image/jpeg" | "image/png" | "image/webp", today: string): Promise<ExtractResult> {
  const client = new Anthropic();
  const usage: Usage[] = [];
  const models = PRIMARY_MODEL === FALLBACK_MODEL ? [PRIMARY_MODEL] : [PRIMARY_MODEL, FALLBACK_MODEL];
  try {
    let last: ExtractResult = { ok: false, error: "AI tidak berhasil membaca gambar. Coba lagi atau isi manual." };
    for (const model of models) {
      const res = await client.messages.parse({
        model,
        max_tokens: 8000,
        output_config: { effort: "low", format: zodOutputFormat(ExtractSchema) },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
              { type: "text", text: `Hari ini ${today} (WIB). Baca screenshot ini.` },
            ],
          },
        ],
      });
      // Token yang benar-benar dipakai (untuk hitung biaya)
      usage.push({
        model: res.model,
        input: (res.usage.input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0),
        output: res.usage.output_tokens ?? 0,
      });
      if (res.stop_reason !== "refusal" && res.stop_reason !== "max_tokens" && res.parsed_output) {
        return { ok: true, data: res.parsed_output, usage };
      }
      // Gagal baca → coba sekali lagi dengan model cadangan
      last = {
        ok: false,
        error: res.stop_reason === "refusal" ? "AI menolak membaca gambar ini." : "AI tidak berhasil membaca gambar. Coba lagi atau isi manual.",
        usage,
      };
    }
    return last;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, error: "ANTHROPIC_API_KEY belum diisi atau tidak valid." };
    if (e instanceof Anthropic.PermissionDeniedError) return { ok: false, error: "API key tidak punya izin." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." };
    if (e instanceof Anthropic.BadRequestError) {
      if (/credit balance/i.test(e.message)) return { ok: false, error: "Saldo API Anthropic habis. Isi saldo di console.anthropic.com → Billing." };
      return { ok: false, error: `Permintaan ditolak: ${e.message}` };
    }
    if (e instanceof Anthropic.APIError) return { ok: false, error: `Layanan AI error (${e.status}). Coba lagi.` };
    if (e instanceof Anthropic.APIConnectionError) return { ok: false, error: "Tidak bisa terhubung ke layanan AI." };
    const msg = e instanceof Error ? e.message : String(e);
    if (/api key|apiKey|ANTHROPIC_API_KEY|authentication/i.test(msg)) return { ok: false, error: "ANTHROPIC_API_KEY belum diisi." };
    throw e;
  }
}
