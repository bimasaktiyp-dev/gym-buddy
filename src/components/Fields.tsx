import { JENIS_KARDIO } from "@/lib/constants";
import { SportIcon } from "./SportIcon";
import { todayJakarta } from "@/lib/dates";

type Val = string | number | null | undefined;
const v = (x: Val) => (x == null ? undefined : String(x));

export function Field({ name, label, unit, defaultValue, step = "any", required, inputMode = "decimal" }: {
  name: string;
  label: string;
  unit?: string;
  defaultValue?: Val;
  step?: string;
  required?: boolean;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <label className="block min-w-0">
      <span className="label">
        {label}
        {unit && <span className="text-slate-400"> ({unit})</span>}
      </span>
      {/* type="text" (bukan number): di iPhone berbahasa Indonesia keyboard desimal mengetik koma, dan input number menolak "122,5". */}
      <input
        name={name}
        type="text"
        inputMode={inputMode}
        pattern={inputMode === "numeric" ? "[0-9]*" : "[0-9]*[.,]?[0-9]*"}
        title={inputMode === "numeric" ? "Angka bulat" : "Angka, boleh pakai koma (mis. 82,5)"}
        autoComplete="off"
        className="input"
        defaultValue={v(defaultValue)?.replace(".", ",")}
        required={required}
        data-step={step}
      />
    </label>
  );
}

export function DayField({ defaultValue, max, label = "Tanggal" }: { defaultValue: string; max: string; label?: string }) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <input name="day" type="date" className="input" defaultValue={defaultValue} max={max} required />
    </label>
  );
}

export type BodyCompValues = Partial<Record<
  "weight_kg" | "bmi" | "fat_pct" | "fat_kg" | "smm_pct" | "smm_kg" | "muscle_pct" | "muscle_kg" | "water_pct" | "water_kg" | "vfat" | "bmr_kcal",
  number | null
>>;

export function BodyCompFields({ d = {} }: { d?: BodyCompValues }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field name="weight_kg" label="Berat" unit="kg" defaultValue={d.weight_kg} required />
      <Field name="bmi" label="BMI" defaultValue={d.bmi} />
      <Field name="fat_pct" label="Lemak" unit="%" defaultValue={d.fat_pct} />
      <Field name="fat_kg" label="Berat lemak" unit="kg" defaultValue={d.fat_kg} />
      <Field name="smm_pct" label="Otot rangka" unit="%" defaultValue={d.smm_pct} />
      <Field name="smm_kg" label="Otot rangka" unit="kg" defaultValue={d.smm_kg} />
      <Field name="muscle_pct" label="Otot total" unit="%" defaultValue={d.muscle_pct} />
      <Field name="muscle_kg" label="Otot total" unit="kg" defaultValue={d.muscle_kg} />
      <Field name="water_pct" label="Air" unit="%" defaultValue={d.water_pct} />
      <Field name="water_kg" label="Berat air" unit="kg" defaultValue={d.water_kg} />
      <Field name="vfat" label="Lemak visceral (V-fat)" defaultValue={d.vfat} />
      <Field name="bmr_kcal" label="Metabolisme" unit="kcal" defaultValue={d.bmr_kcal} />
    </div>
  );
}

export type CardioValues = {
  kind?: string;
  start_time?: string | null;
  duration_min?: number | null;
  active_kcal?: number | null;
  avg_hr?: number | null;
  training_load?: number | null;
  aerobic_te?: number | null;
  recovery_h?: number | null;
};

/** Isi form olahraga. Tanggal ikut di dalam (pakai `day` untuk nilai awal). */
export function CardioFields({ d = {}, day }: { d?: CardioValues; day?: string }) {
  return (
    <div className="space-y-3">
      <fieldset className="min-w-0">
        <legend className="label">Jenis olahraga</legend>
        <div className="grid grid-cols-4 gap-2">
          {Object.entries(JENIS_KARDIO).map(([k, label]) => (
            <label
              key={k}
              className="flex min-h-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 px-1 py-2 text-center text-[11px] font-semibold leading-tight transition has-[:checked]:border-brand has-[:checked]:bg-brand/10 has-[:checked]:text-brand has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand dark:border-white/10 dark:has-[:checked]:text-[#6aa8ff]"
            >
              <input type="radio" name="kind" value={k} defaultChecked={(d.kind ?? "tennis") === k} required className="sr-only" />
              <SportIcon kind={k} size={30} />
              {label.replace(" / beban", "")}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <DayField defaultValue={day ?? todayJakarta()} max={todayJakarta()} />
        <label className="block min-w-0">
          <span className="label">Jam mulai</span>
          <input name="start_time" type="time" className="input" defaultValue={d.start_time ?? undefined} />
        </label>
        <Field name="duration_min" label="Durasi" unit="menit" defaultValue={d.duration_min == null ? null : Math.round(d.duration_min)} required inputMode="numeric" />
        <Field name="active_kcal" label="Kalori aktif" unit="kcal" defaultValue={d.active_kcal} inputMode="numeric" />
      </div>
      <details className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950">
        <summary className="cursor-pointer text-sm font-medium">Data tambahan dari jam (opsional)</summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field name="avg_hr" label="Rata-rata detak" unit="bpm" defaultValue={d.avg_hr} inputMode="numeric" />
          <Field name="training_load" label="Training load" defaultValue={d.training_load} inputMode="numeric" />
          <Field name="aerobic_te" label="Aerobic stress" defaultValue={d.aerobic_te} />
          <Field name="recovery_h" label="Recovery time" unit="jam" defaultValue={d.recovery_h} />
        </div>
      </details>
    </div>
  );
}

export type DailyValues = {
  weight_kg?: number | null;
  kcal?: number | null;
  protein_g?: number | null;
  burned_kcal?: number | null;
  steps?: number | null;
  sleep_h?: number | null;
  resting_hr?: number | null;
  note?: string | null;
  gym?: boolean;
  rest_day?: boolean;
};

/** Semua isi catatan harian satu tanggal, untuk form edit. */
export function DailyFields({ d = {} }: { d?: DailyValues }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field name="weight_kg" label="Berat" unit="kg" defaultValue={d.weight_kg} />
        <Field name="kcal" label="Kalori masuk" unit="kcal" defaultValue={d.kcal} inputMode="numeric" />
        <Field name="protein_g" label="Protein" unit="g" defaultValue={d.protein_g} inputMode="numeric" />
        <Field name="burned_kcal" label="Kalori aktif (Move)" unit="kcal" defaultValue={d.burned_kcal} inputMode="numeric" />
        <Field name="steps" label="Langkah" defaultValue={d.steps} inputMode="numeric" step="1" />
        <Field name="sleep_h" label="Tidur" unit="jam" defaultValue={d.sleep_h} />
        <Field name="resting_hr" label="Detak istirahat" unit="bpm" defaultValue={d.resting_hr} inputMode="numeric" step="1" />
      </div>
      <div className="flex gap-4 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="gym" defaultChecked={d.gym} className="size-4 accent-[var(--color-brand)]" /> Latihan gym
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="rest_day" defaultChecked={d.rest_day} className="size-4 accent-[var(--color-brand)]" /> Hari istirahat
        </label>
      </div>
      <label className="block min-w-0">
        <span className="label">Catatan</span>
        <textarea name="note" rows={2} maxLength={500} className="input" defaultValue={d.note ?? ""} />
      </label>
      <p className="muted text-xs">Kosongkan kolom untuk menghapus angkanya.</p>
    </div>
  );
}
