"use client";

import { useEffect, useState } from "react";
import { Activity, Footprints, Scale, Utensils, PersonStanding } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import { BodyCompFields, CardioFields, DayField, Field } from "@/components/Fields";
import { saveActivity, saveBodyComp, saveCardio, saveNutrition, saveWeight } from "@/app/actions/data";

const TABS = [
  { key: "berat", label: "Berat", icon: Scale },
  { key: "makan", label: "Makan", icon: Utensils },
  { key: "harian", label: "Harian", icon: Footprints },
  { key: "kardio", label: "Kardio", icon: Activity },
  { key: "komposisi", label: "Body comp", icon: PersonStanding },
] as const;
type Key = (typeof TABS)[number]["key"];

export default function InputTabs({ today }: { today: string }) {
  const [tab, setTab] = useState<Key>("berat");

  // Link dari dashboard: /input#makan dst.
  useEffect(() => {
    const pick = () => {
      const h = window.location.hash.slice(1);
      if (TABS.some((t) => t.key === h)) setTab(h as Key);
    };
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, []);

  return (
    // min-w-0: tanpa ini baris tab melebarkan kartu (488px di HP 375px) → halaman harus di-zoom out
    <section className="card min-w-0 p-0">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-100 p-2 dark:border-white/5" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              history.replaceState(null, "", `#${t.key}`);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              tab === t.key ? "bg-brand text-white shadow-sm shadow-brand/30" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {tab === "berat" && (
          <ActionForm key="berat" action={saveWeight} submitLabel="Simpan berat">
            <p className="muted text-sm">Timbang pagi setelah bangun tidur, sebelum makan/minum.</p>
            <div className="grid grid-cols-2 gap-3">
              <DayField defaultValue={today} max={today} />
              <Field name="weight" label="Berat" unit="kg" required />
            </div>
          </ActionForm>
        )}

        {tab === "makan" && (
          <ActionForm key="makan" action={saveNutrition} submitLabel="Simpan makan">
            <p className="muted text-sm">Boleh diisi telat. Hari yang kosong tidak dihitung gagal.</p>
            <DayField defaultValue={today} max={today} />
            <div className="grid grid-cols-2 gap-3">
              <Field name="kcal" label="Kalori masuk" unit="kcal" inputMode="numeric" />
              <Field name="protein" label="Protein" unit="g" inputMode="numeric" />
            </div>
          </ActionForm>
        )}

        {tab === "harian" && (
          <ActionForm key="harian" action={saveActivity} submitLabel="Simpan data harian">
            <p className="muted text-sm">Data dari jam/HP hari itu, walau tidak olahraga. Isi yang ada saja, sekecil apa pun angkanya. Kalori pakai angka &quot;Move&quot; di Huawei (kalori aktif), bukan totalnya.</p>
            <DayField defaultValue={today} max={today} />
            <div className="grid grid-cols-2 gap-3">
              <Field name="burned_kcal" label="Kalori aktif (Move)" unit="kcal" inputMode="numeric" />
              <Field name="steps" label="Langkah" inputMode="numeric" step="1" />
              <Field name="sleep_h" label="Tidur" unit="jam" />
              <Field name="resting_hr" label="Detak istirahat" unit="bpm" inputMode="numeric" step="1" />
            </div>
            <label className="block">
              <span className="label">Catatan (opsional)</span>
              <textarea name="note" rows={2} maxLength={500} className="input" placeholder="mis. kaki pegal, makan di luar, kurang tidur" />
            </label>
          </ActionForm>
        )}

        {tab === "kardio" && (
          <ActionForm key="kardio" action={saveCardio} submitLabel="Simpan kardio" resetOnSuccess>
            <DayField defaultValue={today} max={today} />
            <CardioFields />
          </ActionForm>
        )}

        {tab === "komposisi" && (
          <ActionForm key="komposisi" action={saveBodyComp} submitLabel="Simpan body comp" resetOnSuccess>
            <p className="muted text-sm">Lebih cepat lewat upload screenshot OKOK. Ini cadangan kalau AI salah baca.</p>
            <DayField defaultValue={today} max={today} />
            <BodyCompFields />
          </ActionForm>
        )}
      </div>
    </section>
  );
}
