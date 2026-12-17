import Link from "next/link";
import { ChevronRight, Flame, Info, Utensils } from "lucide-react";

const n = (v: number) => Math.round(v).toLocaleString("id-ID");

/**
 * Gauge setengah lingkaran ala "Stay Fit" Huawei Health.
 * Kiri (merah) = surplus, tengah 0, kanan (hijau) = defisit. Penanda "Goal" = defisit yang direncanakan.
 */
export default function DeficitGauge({ resting, active, burnTarget, intake, intakeTarget, goal, baseSource }: {
  resting: number | null; // resting (BMR) yang sudah terbakar sampai jam ini
  active: number; // kalori aktif (Move) hari ini
  burnTarget: number | null; // target total terbakar (base + target Move)
  intake: number | null;
  intakeTarget: number;
  goal: number | null; // defisit yang direncanakan
  baseSource: "profil" | "okok" | null;
}) {
  const burned = resting != null ? resting + active : null;
  const deficit = burned != null ? burned - (intake ?? 0) : null;
  const need = Math.max(Math.abs(deficit ?? 0), Math.abs(goal ?? 0)) + 300;
  const R = Math.max(1200, Math.ceil(need / 300) * 300); // rentang skala ±R
  const step = R / 4; // label tiap 1/4 (±1200 → tiap 300 seperti Huawei: -1200,-900,...)
  const labels = Array.from({ length: 9 }, (_, i) => -R + i * step);

  // Geometri: pusat (150,150), jari-jari 120. Sudut 180° (kiri) … 0° (kanan).
  const cx = 150, cy = 150, r = 120;
  const ang = (v: number) => Math.PI * (1 - (Math.max(-R, Math.min(R, v)) + R) / (2 * R));
  const pt = (v: number, rad: number) => [cx + rad * Math.cos(ang(v)), cy - rad * Math.sin(ang(v))].map((x) => x.toFixed(2)).join(" ");
  const needleDeg = deficit == null ? -90 : 90 - (ang(deficit) * 180) / Math.PI; // 0° = tegak lurus ke atas

  const status =
    deficit == null ? null
    : deficit < 0 ? { t: "Surplus", c: "bg-red-500/12 text-red-600 dark:text-red-400" }
    : goal != null && deficit >= goal ? { t: "Lewat target", c: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" }
    : { t: "Defisit", c: "bg-amber-400/15 text-amber-700 dark:text-amber-300" };

  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Defisit kalori</h2>
        <Link href="/input#makan" className="muted inline-flex items-center gap-0.5 text-sm">
          Catat makan <ChevronRight className="size-4" />
        </Link>
      </div>

      <div className="relative mx-auto max-w-[340px]">
        <svg viewBox="0 0 300 168" className="w-full" role="img" aria-label={deficit == null ? "Defisit belum bisa dihitung" : `Defisit kalori ${n(deficit)} kcal`}>
          <defs>
            <linearGradient id="gb-gauge" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#ef4444" />
              <stop offset="0.3" stopColor="#f59e0b" />
              <stop offset="0.5" stopColor="#eab308" />
              <stop offset="0.72" stopColor="#84cc16" />
              <stop offset="1" stopColor="#10b981" />
            </linearGradient>
          </defs>
          {/* busur warna */}
          <path d={`M ${pt(-R, r)} A ${r} ${r} 0 0 1 ${pt(R, r)}`} fill="none" stroke="url(#gb-gauge)" strokeWidth="14" strokeLinecap="round" />
          {/* garis skala */}
          {Array.from({ length: 33 }, (_, i) => -R + (i * 2 * R) / 32).map((v, i) => (
            <line key={i} x1={pt(v, 100).split(" ")[0]} y1={pt(v, 100).split(" ")[1]} x2={pt(v, i % 4 === 0 ? 88 : 94).split(" ")[0]} y2={pt(v, i % 4 === 0 ? 88 : 94).split(" ")[1]}
              stroke="var(--chart-text)" strokeOpacity={i % 4 === 0 ? 0.7 : 0.35} strokeWidth={i % 4 === 0 ? 1.6 : 1} />
          ))}
          {/* angka skala */}
          {labels.map((v) => {
            const [x, y] = pt(v, 76).split(" ");
            return (
              <text key={v} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="9.5" fill="var(--chart-text)"
                transform={`rotate(${(90 - (ang(v) * 180) / Math.PI).toFixed(1)} ${x} ${y})`}>
                {v === 0 ? "0" : v.toLocaleString("id-ID")}
              </text>
            );
          })}
          {/* penanda target */}
          {goal != null && (() => {
            const [x, y] = pt(goal, 108).split(" ");
            const deg = (90 - (ang(goal) * 180) / Math.PI).toFixed(1);
            return (
              <g transform={`rotate(${deg} ${x} ${y})`}>
                <rect x={Number(x) - 7} y={Number(y) - 11} width="14" height="22" rx="7" fill="var(--chart-text)" opacity="0.35" />
                <text x={x} y={Number(y) - 16} textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--chart-text)">Target</text>
              </g>
            );
          })()}
          {/* jarum */}
          {deficit != null && (
            <g className="gauge-needle" style={{ "--a": `${needleDeg.toFixed(1)}deg`, transformOrigin: `${cx}px ${cy}px` } as React.CSSProperties}>
              <path d={`M ${cx - 2.5} ${cy - 70} L ${cx + 2.5} ${cy - 70} L ${cx + 1} ${cy - 112} L ${cx - 1} ${cy - 112} Z`} className="fill-slate-800 dark:fill-white" />
            </g>
          )}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
          <div className="muted text-xs">Defisit kalori</div>
          <div className="font-display text-4xl font-extrabold tabular-nums leading-tight">{deficit == null ? "–" : n(deficit)}</div>
        </div>
      </div>
      {status && (
        <div className="mt-1 text-center">
          <span className={`chip text-[11px] ${status.c}`}>
            {status.t}
            {goal != null ? ` · target ${n(goal)}` : ""}
          </span>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <div className="muted flex items-center gap-1.5 text-sm">
            <span className="flex size-5 items-center justify-center rounded-full bg-orange-500 text-white"><Flame className="size-3" /></span>
            Total terbakar
          </div>
          <div className="mt-0.5 tabular-nums">
            <span className="text-2xl font-bold">{burned == null ? "–" : n(burned)}</span>
            {burnTarget != null && <span className="muted text-sm"> / {n(burnTarget)} kcal</span>}
          </div>
          {resting != null && (
            <div className="muted mt-0.5 text-xs tabular-nums">
              Aktif {n(active)} · Resting {n(resting)}
            </div>
          )}
        </div>
        <div className="text-right">
          <div className="muted flex items-center justify-end gap-1.5 text-sm">
            <span className="flex size-5 items-center justify-center rounded-full bg-teal-500 text-white"><Utensils className="size-3" /></span>
            Total makan
          </div>
          <div className="mt-0.5 tabular-nums">
            <span className="text-2xl font-bold">{n(intake ?? 0)}</span>
            <span className="muted text-sm"> / {n(intakeTarget)} kcal</span>
          </div>
        </div>
      </div>
      <p className="muted mt-3 flex gap-1.5 text-[11px] leading-snug">
        <Info className="mt-px size-3.5 shrink-0" />
        {burned == null
          ? "Lengkapi profil (tinggi, tahun lahir, jenis kelamin) atau timbang di OKOK supaya pembakaran bisa diperkirakan."
          : `Sama seperti Huawei: terbakar = resting + aktif (Move). Resting = BMR ${baseSource === "okok" ? "dari timbangan OKOK" : "dari profil"} yang terus bertambah sampai jam sekarang; target terbakar = BMR sehari penuh + target Move.`}
      </p>
    </section>
  );
}
