"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ActionForm from "@/components/ActionForm";
import { BodyCompFields, CardioFields, DayField, Field } from "@/components/Fields";
import { saveActivity, saveBodyComp, saveCardio } from "@/app/actions/data";
import { Activity, Camera, Footprints, Loader2, PersonStanding, Utensils } from "lucide-react";
import type { Extracted } from "@/lib/extract";

type Status = { s: "idle" } | { s: "reading" } | { s: "error"; msg: string } | { s: "done"; data: Extracted; n: number };

/** Perkecil gambar di HP sebelum dikirim (lebih cepat & hemat). */
async function toJpegBase64(file: File, maxSide = 1600): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return url.slice(url.indexOf(",") + 1);
}

const validDay = (d: string | null | undefined, today: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today ? d : today);

/** only="okok": versi khusus menu Komposisi tubuh (hanya screenshot timbangan OKOK). */
export default function Uploader({ today, isFirst, only }: { today: string; isFirst: boolean; only?: "okok" }) {
  const [st, setSt] = useState<Status>({ s: "idle" });
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setSaved(false);
    setSt({ s: "reading" });
    try {
      const image = await toJpegBase64(file);
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, mediaType: "image/jpeg" }),
      });
      const json = (await res.json().catch(() => null)) as { ok: boolean; data?: Extracted; error?: string } | null;
      if (!json?.ok || !json.data) setSt({ s: "error", msg: json?.error ?? `Gagal (${res.status}).` });
      else setSt({ s: "done", data: json.data, n: Date.now() });
    } catch (e) {
      setSt({ s: "error", msg: e instanceof Error ? e.message : "Gagal membaca gambar." });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const reset = () => {
    setSt({ s: "idle" });
    setSaved(false);
  };

  return (
    <div className="space-y-4">
      {st.s !== "done" && (
        <label className={`card flex cursor-pointer flex-col items-center gap-3 border-2 border-dashed border-brand/30 bg-gradient-to-b from-brand/5 to-transparent px-6 py-10 text-center transition hover:border-brand/60 ${st.s === "reading" ? "pointer-events-none" : ""}`}>
          <span className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-mint text-white shadow-lg shadow-brand/30">
            {st.s === "reading" ? <Loader2 className="size-7 animate-spin" /> : <Camera className="size-7" />}
          </span>
          <span className="text-base font-semibold">{st.s === "reading" ? "AI lagi baca screenshot..." : only ? "Pilih screenshot OKOK" : "Pilih atau ambil screenshot"}</span>
          <span className="muted max-w-xs text-xs">
            {only ? "Halaman Details di aplikasi OKOK. " : "AI mengenali jenisnya sendiri. "}Gambar tidak disimpan, hanya angkanya.
          </span>
          <span className={`mt-1 flex-wrap justify-center gap-1.5 ${only ? "hidden" : "flex"}`}>
            {[
              { i: PersonStanding, t: "Timbangan OKOK" },
              { i: Utensils, t: "Makan Huawei" },
              { i: Footprints, t: "Aktivitas harian" },
              { i: Activity, t: "Olahraga" },
            ].map(({ i: I, t }) => (
              <span key={t} className="chip bg-white text-slate-600 shadow-sm dark:bg-navy-850 dark:text-slate-300">
                <I className="size-3.5" /> {t}
              </span>
            ))}
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={st.s === "reading"}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
      )}

      {st.s === "error" && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{st.msg}</p>}

      {st.s === "done" && (
        <div className="space-y-3">
          <div className="card">
            <p className="text-sm">
              <b>Terbaca:</b> {st.data.note}
            </p>
            <p className="muted mt-1 text-xs">Cek angkanya dulu. Kalau ada yang salah, perbaiki sebelum simpan. Gambar tidak disimpan.</p>
          </div>

          {st.data.kind === "okok" && st.data.okok && (
            <section className="card">
              <h2 className="card-title mb-2">Body comp (OKOK)</h2>
              {isFirst && <p className="mb-2 text-xs text-mint-dark dark:text-mint">Ini data OKOK pertama kamu: jadi titik awal untuk melihat perubahan lemak &amp; otot.</p>}
              <ActionForm key={st.n} action={saveBodyComp} submitLabel="Simpan body comp" onSuccess={() => setSaved(true)}>
                <input type="hidden" name="source" value="okok" />
                <input type="hidden" name="labels" value={JSON.stringify(st.data.okok.labels ?? null)} />
                {st.data.okok.height_cm != null && <input type="hidden" name="height_cm" value={st.data.okok.height_cm} />}
                <DayField defaultValue={today} max={today} label="Tanggal timbang" />
                <BodyCompFields d={st.data.okok} />
              </ActionForm>
            </section>
          )}

          {only && st.data.kind !== "okok" && (
            <p className="card text-sm">
              Ini bukan screenshot timbangan OKOK. Untuk screenshot Huawei pakai menu{" "}
              <Link href="/upload" className="text-brand underline dark:text-[#6aa8ff]">Upload</Link>.
            </p>
          )}

          {!only && st.data.kind === "nutrition" && st.data.nutrition && (
            <section className="card">
              <h2 className="card-title mb-2">Catatan makan (Huawei)</h2>
              <p className="muted mb-2 text-xs">Pastikan tanggalnya benar, terutama kalau diisi besok paginya.</p>
              <ActionForm key={st.n} action={saveActivity} submitLabel="Simpan" onSuccess={() => setSaved(true)}>
                <DayField defaultValue={validDay(st.data.nutrition.day, today)} max={today} />
                <div className="grid grid-cols-2 gap-3">
                  <Field name="kcal" label="Kalori masuk" unit="kcal" defaultValue={st.data.nutrition.kcal_consumed} inputMode="numeric" />
                  <Field name="protein" label="Protein" unit="g" defaultValue={st.data.nutrition.protein_g} inputMode="numeric" />
                  <Field name="burned_kcal" label="Kalori aktif (Move)" unit="kcal" defaultValue={st.data.daily?.burned_kcal} inputMode="numeric" />
                </div>
              </ActionForm>
            </section>
          )}

          {!only && st.data.kind === "daily" && st.data.daily && (
            <section className="card">
              <h2 className="card-title mb-2">Aktivitas harian</h2>
              <ActionForm key={st.n} action={saveActivity} submitLabel="Simpan data harian" onSuccess={() => setSaved(true)}>
                <DayField defaultValue={validDay(st.data.daily.day, today)} max={today} />
                <div className="grid grid-cols-2 gap-3">
                  <Field name="burned_kcal" label="Kalori aktif (Move)" unit="kcal" defaultValue={st.data.daily.burned_kcal} inputMode="numeric" />
                  <Field name="steps" label="Langkah" defaultValue={st.data.daily.steps} inputMode="numeric" step="1" />
                  <Field name="sleep_h" label="Tidur" unit="jam" defaultValue={st.data.daily.sleep_h} />
                  <Field name="resting_hr" label="Detak istirahat" unit="bpm" defaultValue={st.data.daily.resting_hr} inputMode="numeric" step="1" />
                </div>
              </ActionForm>
            </section>
          )}

          {!only && st.data.kind === "workout" && st.data.workout && (
            <section className="card">
              <h2 className="card-title mb-2">Olahraga (Huawei)</h2>
              <ActionForm key={st.n} action={saveCardio} submitLabel="Simpan olahraga" onSuccess={() => setSaved(true)}>
                <CardioFields d={st.data.workout} day={validDay(st.data.workout.day, today)} />
              </ActionForm>
            </section>
          )}

          {!only && st.data.kind === "trainer_program" && (
            <p className="card text-sm">
              Ini kelihatannya program dari pelatih. Ketik sekali di{" "}
              <a href="/gym#program" className="font-semibold text-brand underline">menu Gym → Program</a>, lalu tiap latihan tinggal isi bebannya.
            </p>
          )}

          {!only && (st.data.kind === "unknown" ||
            (st.data.kind === "okok" && !st.data.okok) ||
            (st.data.kind === "nutrition" && !st.data.nutrition) ||
            (st.data.kind === "daily" && !st.data.daily) ||
            (st.data.kind === "workout" && !st.data.workout)) && (
            <p className="card text-sm">
              Jenis screenshot ini belum dikenali. Coba screenshot lain, atau <Link href="/input" className="text-brand underline dark:text-[#6aa8ff]">isi manual</Link>.
            </p>
          )}

          <button type="button" onClick={reset} className={saved ? "btn-primary w-full" : "btn-ghost w-full"}>
            {saved ? "Upload screenshot lain" : "Batal, pilih gambar lain"}
          </button>
        </div>
      )}
    </div>
  );
}
