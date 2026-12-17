import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleDashed, Footprints, Utensils, XCircle } from "lucide-react";
import { MIN_DEFICIT, walkMinutes, type DayDeficit, type DeficitLevel } from "@/lib/deficit";

const LEVEL: Record<DeficitLevel, { label: string; icon: typeof CheckCircle2; box: string; chip: string; dot: string }> = {
  aman: {
    label: "Defisit aman",
    icon: CheckCircle2,
    box: "",
    chip: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  tipis: {
    label: "Defisit tipis",
    icon: AlertTriangle,
    box: "border-amber-300/70 bg-amber-50/80 dark:border-amber-400/30 dark:bg-amber-500/10",
    chip: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
    dot: "bg-amber-400",
  },
  gagal: {
    label: "Gagal defisit",
    icon: XCircle,
    box: "border-red-300/70 bg-red-50/80 dark:border-red-400/30 dark:bg-red-500/10",
    chip: "bg-red-500/12 text-red-700 dark:bg-red-400/15 dark:text-red-300",
    dot: "bg-red-500",
  },
  kosong: {
    label: "Belum ada data",
    icon: CircleDashed,
    box: "",
    chip: "bg-slate-500/10 text-slate-500 dark:text-slate-400",
    dot: "bg-slate-300 dark:bg-white/15",
  },
};

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const n = (v: number) => Math.round(v).toLocaleString("id-ID");

function Meter({ value, max, over, color }: { value: number; max: number; over?: boolean; color: string }) {
  const pct = Math.min(100, (value / max) * 100);
  const overPct = over && value > max ? Math.min(40, ((value - max) / max) * 100) : 0;
  return (
    <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
      <div className={`bar-fill h-full ${overPct ? "rounded-l-full" : "rounded-full"} ${color}`} style={{ width: `${overPct ? 100 - overPct : pct}%` }} />
      {overPct > 0 && <div className="bar-fill ml-0.5 h-full rounded-r-full bg-red-500" style={{ width: `${overPct}%` }} />}
    </div>
  );
}

/** Kartu status defisit hari ini + 7 hari terakhir. */
export default function DeficitCard({
  today,
  week,
  target,
  moveTarget,
  weight,
  hourWib,
  profileComplete,
}: {
  today: DayDeficit;
  week: DayDeficit[];
  target: number;
  moveTarget: number;
  weight: number | null;
  hourWib: number;
  profileComplete: boolean;
}) {
  const L = LEVEL[today.level];
  const Icon = L.icon;
  const active = today.active ?? 0;
  const moveShort = Math.max(0, moveTarget - active);
  const evening = hourWib >= 17;
  const need = today.level === "gagal" || today.level === "tipis" ? Math.max(today.over, today.deficit != null ? MIN_DEFICIT - today.deficit : 0) : 0;
  const recorded = week.filter((d) => d.level !== "kosong");
  const okDays = recorded.filter((d) => d.level === "aman").length;

  let msg: string;
  if (today.level === "kosong") msg = "Isi kalori makan hari ini supaya defisitnya bisa dicek.";
  else if (today.level === "aman")
    msg = today.deficit != null ? `Perkiraan defisit sampai akhir hari ${n(today.deficit)} kcal. Kalau konsisten begini ≈ ${((today.deficit * 7) / 7700).toLocaleString("id-ID", { maximumFractionDigits: 1 })} kg/minggu.` : "Makan masih di bawah batas. Pertahankan!";
  else if (today.level === "gagal")
    msg = today.deficit != null ? `Makan ${n(today.intake!)} kcal, perkiraan bakar cuma ${n(today.burnEst!)} kcal. Surplus ${n(-today.deficit)} kcal.` : `Makan ${n(today.intake!)} kcal, lewat ${n(today.over)} kcal dari batas.`;
  else msg = today.over > 0 ? `Makan lewat ${n(today.over)} kcal dari batas ${n(target)} kcal.` : `Defisit cuma ${n(today.deficit!)} kcal, di bawah ${MIN_DEFICIT} kcal.`;

  // Ringkasan 1 baris untuk bar kecil
  const short =
    today.level === "kosong"
      ? "isi kalori makan dulu"
      : today.level === "aman"
        ? today.deficit != null
          ? `perkiraan malam ±${n(today.deficit)} kcal`
          : `${n(today.intake!)} / ${n(target)} kcal`
        : today.level === "gagal"
          ? today.deficit != null
            ? `surplus ${n(-today.deficit)} kcal`
            : `lewat ${n(today.over)} kcal`
          : today.over > 0
            ? `makan lewat ${n(today.over)} kcal`
            : `defisit cuma ${n(today.deficit!)} kcal`;

  return (
    <details className={`group rounded-2xl border bg-white shadow-sm dark:bg-navy-900 ${L.box || "border-slate-200/80 dark:border-white/5"}`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm [&::-webkit-details-marker]:hidden">
        <span className={`chip shrink-0 px-2 py-0.5 ${L.chip}`}>
          <Icon className="size-3.5" /> {L.label}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] tabular-nums">
          <span className="muted">Hari ini: </span>
          {short}
          {moveShort > 0 && today.level !== "kosong" && today.level !== "aman" && <span className="muted"> · gerak kurang</span>}
        </span>
        <ChevronDown className="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>

      <div className="border-t border-slate-200/70 px-4 pb-4 pt-3 dark:border-white/5">
      <p className="text-sm">
        {msg}
        {today.level === "kosong" && (
          <>
            {" "}
            <Link href="/input#makan" className="font-semibold text-brand underline">Isi sekarang</Link>
          </>
        )}
      </p>
      {!evening && today.level !== "kosong" && <p className="muted mt-0.5 text-[11px]">Perkiraan akhir hari: resting dihitung sehari penuh. Gauge di bawah = yang sudah terbakar sampai jam ini, jadi angkanya lebih kecil.</p>}

      {/* Saran menutup kelebihan */}
      {need > 0 && (
        <div className="mt-3 rounded-2xl bg-white/70 p-3 text-sm dark:bg-navy-950/50">
          <b>Cara nutupnya (±{n(need)} kcal):</b>
          <ul className="mt-1 space-y-0.5 text-[13px]">
            <li className="flex items-start gap-2">
              <Footprints className="mt-0.5 size-4 shrink-0 text-mint-dark dark:text-mint" /> Jalan cepat ±{walkMinutes(need, weight)} menit
            </li>
            <li className="flex items-start gap-2">
              <Utensils className="mt-0.5 size-4 shrink-0 text-orange-500" /> Atau makan berikutnya lebih ringan (kurangi nasi/gorengan/minuman manis)
            </li>
          </ul>
        </div>
      )}

      {/* Meteran */}
      <div className="mt-3 space-y-2.5">
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="muted">Makan vs batas</span>
            <b className={`tabular-nums ${today.over > 0 ? "text-red-600 dark:text-red-400" : ""}`}>
              {today.intake != null ? n(today.intake) : "–"} / {n(target)} kcal
            </b>
          </div>
          <Meter value={today.intake ?? 0} max={target} over color="bg-gradient-to-r from-brand to-sky-400" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="muted">Kalori aktif (Move)</span>
            <b className="tabular-nums">
              {today.active != null ? n(active) : "–"} / {n(moveTarget)} kcal
            </b>
          </div>
          <Meter value={active} max={moveTarget} color="bg-gradient-to-r from-mint-dark to-mint" />
          {moveShort > 0 && (evening || today.level === "gagal" || today.level === "tipis") && (
            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
              Pembakaran kurang {n(moveShort)} kcal. Jalan ±{walkMinutes(moveShort, weight)} menit sudah cukup.
            </p>
          )}
        </div>
      </div>

      {/* 7 hari */}
      <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-white/5">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-xs font-semibold">7 hari terakhir</span>
          <span className="muted text-[11px]">{recorded.length ? `aman ${okDays} dari ${recorded.length} hari tercatat` : "belum ada data"}</span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {week.map((d, i) => {
            const W = LEVEL[d.level];
            return (
              <div key={d.day} className="flex flex-col items-center gap-1" title={`${W.label}${d.deficit != null ? ` (${d.deficit >= 0 ? "defisit" : "surplus"} ${n(Math.abs(d.deficit))} kcal)` : ""}`}>
                <span className={`flex size-7 items-center justify-center rounded-full text-[10px] font-bold text-white ${W.dot}`}>
                  {d.level === "aman" ? "✓" : d.level === "gagal" ? "✕" : d.level === "tipis" ? "!" : ""}
                </span>
                <span className={`text-[10px] ${i === week.length - 1 ? "font-bold" : "muted"}`}>{i === week.length - 1 ? "Ini" : HARI[new Date(`${d.day}T00:00:00Z`).getUTCDay()]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {!profileComplete && (
        <p className="muted mt-3 text-[11px]">
          Lengkapi <Link href="/profil" className="underline">profil</Link> (tinggi, tahun lahir, jenis kelamin) supaya perkiraan pembakaran harian lebih akurat.
        </p>
      )}
      </div>
    </details>
  );
}
