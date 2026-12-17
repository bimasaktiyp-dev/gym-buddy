import { ListOrdered } from "lucide-react";
import { fmt, signed } from "@/components/Stats";
import type { BodyComp } from "@/lib/data";
import { formatDay } from "@/lib/dates";

type Key = "weight_kg" | "bmi" | "fat_pct" | "fat_kg" | "smm_pct" | "smm_kg" | "muscle_pct" | "muscle_kg" | "water_pct" | "water_kg" | "vfat" | "bmr_kcal";

/** Semua angka OKOK, urut seperti di aplikasi OKOK. good = arah yang bagus saat program turun berat. */
const ROWS: { k: Key; label: string; unit: string; digits: number; good: "down" | "up" | "keep" | null }[] = [
  { k: "weight_kg", label: "Berat", unit: "kg", digits: 1, good: "down" },
  { k: "bmi", label: "BMI", unit: "", digits: 1, good: "down" },
  { k: "fat_pct", label: "Lemak", unit: "%", digits: 1, good: "down" },
  { k: "fat_kg", label: "Berat lemak", unit: "kg", digits: 1, good: "down" },
  { k: "smm_pct", label: "Otot rangka", unit: "%", digits: 1, good: "up" },
  { k: "smm_kg", label: "Otot rangka", unit: "kg", digits: 1, good: "keep" },
  { k: "muscle_pct", label: "Otot total", unit: "%", digits: 1, good: "up" },
  { k: "muscle_kg", label: "Otot total", unit: "kg", digits: 1, good: "keep" },
  { k: "water_pct", label: "Air", unit: "%", digits: 1, good: "up" },
  { k: "water_kg", label: "Berat air", unit: "kg", digits: 1, good: null },
  { k: "vfat", label: "Lemak visceral (V-fat)", unit: "", digits: 0, good: "down" },
  { k: "bmr_kcal", label: "Metabolisme (BMR)", unit: "kcal", digits: 0, good: null },
];

const parse = (s: string | null): Partial<Record<Key, string>> => {
  try {
    return s ? JSON.parse(s) : {};
  } catch {
    return {};
  }
};

/** Warna label status OKOK. Teksnya selalu ditampilkan, warna hanya penegas. */
function labelClass(t: string) {
  const x = t.toLowerCase();
  if (/obes|over|high|tinggi|gemuk/.test(x)) return /high|tinggi/.test(x) && !/obes/.test(x) ? "bg-amber-400/15 text-amber-700 dark:text-amber-300" : "bg-red-500/12 text-red-700 dark:text-red-300";
  if (/perfect|normal|standar|excellent|good|ideal|sehat/.test(x)) return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
  if (/low|under|rendah|kurang/.test(x)) return "bg-sky-500/12 text-sky-700 dark:text-sky-300";
  return "bg-slate-500/10 text-slate-600 dark:text-slate-300";
}

function Change({ v, row, label }: { v: number | null; row: (typeof ROWS)[number]; label: string }) {
  if (v == null) return null;
  const ok =
    row.good == null || Math.abs(v) < 0.05
      ? null
      : row.good === "down"
        ? v < 0
        : row.good === "up"
          ? v > 0
          : v > -0.3;
  return (
    <span className="whitespace-nowrap">
      {label}{" "}
      <b className={ok == null ? "" : ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
        {signed(v, row.digits)}
        {row.unit === "%" ? " poin" : row.unit ? ` ${row.unit}` : ""}
      </b>
    </span>
  );
}

export default function AllMetrics({ latest, prev, first }: { latest: BodyComp; prev: BodyComp | null; first: BodyComp | null }) {
  const labels = parse(latest.labels);
  const hasLabels = Object.keys(labels).length > 0;
  const diff = (a: BodyComp | null, k: Key) => (a && a.id !== latest.id && latest[k] != null && a[k] != null ? latest[k]! - a[k]! : null);
  return (
    <section className="card">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 className="card-title">
          <ListOrdered className="size-4 text-brand" /> Semua data OKOK
        </h2>
        <span className="muted text-xs">{formatDay(latest.day)}</span>
      </div>
      <p className="muted mb-2 text-xs">
        {prev && prev.id !== latest.id ? `Dibanding ${formatDay(prev.day)}` : "Belum ada pembanding"}
        {first && first.id !== latest.id ? ` dan titik awal ${formatDay(first.day)}` : ""}. Hijau = arah yang bagus untuk turun berat.
        {!hasLabels && " Status (Obese/Low/Perfect) muncul untuk data dari screenshot berikutnya."}
      </p>
      <ul className="divide-y divide-slate-100 dark:divide-white/5">
        {ROWS.map((r) => {
          const val = latest[r.k];
          const lb = labels[r.k];
          const dPrev = diff(prev, r.k);
          const dFirst = diff(first, r.k);
          return (
            <li key={r.k} className="py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-sm">
                  {r.label}
                  {r.unit && <span className="muted"> ({r.unit})</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {lb && <span className={`chip px-2 py-0.5 text-[10px] ${labelClass(lb)}`}>{lb}</span>}
                  <b className="text-base tabular-nums">{fmt(val, r.digits)}</b>
                </span>
              </div>
              {(dPrev != null || dFirst != null) && (
                <div className="muted mt-0.5 flex flex-wrap justify-end gap-x-3 text-[11px] tabular-nums">
                  <Change v={dPrev} row={r} label="vs lalu" />
                  <Change v={dFirst} row={r} label="sejak awal" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
