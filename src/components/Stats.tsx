import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { BodyComp, Tone } from "@/lib/data";
import { tone } from "@/lib/data";
import { Sparkline } from "./Charts";

export function fmt(n: number | null | undefined, digits = 1) {
  if (n == null) return "–";
  return n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function signed(n: number | null | undefined, digits = 1) {
  if (n == null) return "";
  const s = fmt(Math.abs(n), digits);
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : `±${s}`;
}

const TONE: Record<Tone, { cls: string; label: string }> = {
  good: { cls: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300", label: "Bagus" },
  neutral: { cls: "bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300", label: "Stabil" },
  bad: { cls: "bg-red-500/12 text-red-700 dark:bg-red-400/15 dark:text-red-300", label: "Perhatian" },
  none: { cls: "bg-slate-500/10 text-slate-500 dark:text-slate-400", label: "Baru" },
};

export function ToneBadge({ t }: { t: Tone }) {
  return <span className={`chip px-2 py-0.5 text-[10px] ${TONE[t].cls}`}>{TONE[t].label}</span>;
}

function Delta({ v, unit, digits }: { v: number | null; unit: string; digits: number }) {
  if (v == null) return <span className="muted text-xs">belum ada pembanding</span>;
  const Icon = v > 0.0001 ? ArrowUpRight : v < -0.0001 ? ArrowDownRight : Minus;
  return (
    <span className="muted inline-flex items-center gap-0.5 text-xs tabular-nums">
      <Icon className="size-3.5" />
      {signed(v, digits)} {unit}
    </span>
  );
}

function Tile({ label, value, unit, delta, t, digits = 1, spark, color }: {
  label: string;
  value: number | null;
  unit: string;
  delta: number | null;
  t: Tone;
  digits?: number;
  spark: number[];
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-navy-950/60">
      <div className="flex items-center justify-between gap-1">
        <span className="muted truncate text-xs font-medium">{label}</span>
        <ToneBadge t={t} />
      </div>
      <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
        {fmt(value, digits)}
        {value != null && unit && <span className="ml-1 text-xs font-medium text-slate-400">{unit}</span>}
      </div>
      <Delta v={delta} unit={unit} digits={digits} />
      <div className="mt-2">
        <Sparkline values={spark} color={color} />
      </div>
    </div>
  );
}

const d = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null ? null : a - b);
const series = (comps: BodyComp[], k: keyof BodyComp) => comps.slice(-12).map((c) => c[k]).filter((x): x is number => typeof x === "number");

/** 4 angka utama dibanding body comp sebelumnya (≈ minggu lalu), dengan tren mini. */
export function MainStats({ comps, latest, prev }: { comps: BodyComp[]; latest: BodyComp; prev: BodyComp | null }) {
  const dw = d(latest.weight_kg, prev?.weight_kg);
  const df = d(latest.fat_kg, prev?.fat_kg);
  const dm = d(latest.smm_kg, prev?.smm_kg);
  const dv = d(latest.vfat, prev?.vfat);
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Tile label="Berat" value={latest.weight_kg} unit="kg" delta={dw} t={tone(dw, "down", 0.2)} spark={series(comps, "weight_kg")} color="var(--series-1)" />
      <Tile label="Lemak tubuh" value={latest.fat_kg} unit="kg" delta={df} t={tone(df, "down", 0.2)} spark={series(comps, "fat_kg")} color="var(--series-2)" />
      <Tile label="Otot rangka" value={latest.smm_kg} unit="kg" delta={dm} t={tone(dm, "keep", 0.2)} spark={series(comps, "smm_kg")} color="var(--series-3)" />
      <Tile label="Lemak visceral" value={latest.vfat} unit="" delta={dv} t={tone(dv, "down", 0.4)} digits={0} spark={series(comps, "vfat")} color="var(--series-4)" />
    </div>
  );
}

export function ProgressBar({ pct, color = "from-brand to-mint" }: { pct: number; color?: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
      <div className={`bar-fill h-full rounded-full bg-gradient-to-r ${color}`} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}
